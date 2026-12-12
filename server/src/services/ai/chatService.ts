import { Conversation, type IAiCitation } from "../../modules/ai-assistant/ai.model.js";
import { Message } from "../../modules/discussions/message.model.js";
import { PLAN_LIMITS } from "../../modules/subscriptions/subscription.constants.js";
import { Subscription } from "../../modules/subscriptions/subscription.model.js";
import { NotFoundError } from "../../utils/errors.js";
import { AiUsage } from "./aiUsage.model.js";
import {
  generateResponseText,
  getOpenAIConfigStatus,
  streamResponseText,
  type OpenAIUsageStats,
} from "./openaiProvider.js";
import { buildGroundedPrompt, recordAiUsage } from "./ragService.js";

async function resolveOrCreateConversation(params: {
  organizationId: string;
  userId: string;
  conversationId?: string;
  titleSeed: string;
  projectId?: string;
  documentIds?: string[];
}) {
  if (params.conversationId) {
    const existing = await Conversation.findOne({
      _id: params.conversationId,
      organizationId: params.organizationId,
      userId: params.userId,
    });
    if (!existing) throw new NotFoundError("Conversation not found");
    return existing;
  }

  return Conversation.create({
    organizationId: params.organizationId,
    userId: params.userId,
    title: params.titleSeed.slice(0, 80),
    projectId: params.projectId || undefined,
    documentIds: params.documentIds ?? [],
  });
}

export async function runChatSync(params: {
  organizationId: string;
  userId: string;
  role: string;
  query: string;
  conversationId?: string;
  projectId?: string;
  documentIds?: string[];
}): Promise<{
  conversationId: string;
  answer: string;
  citations: IAiCitation[];
  usage: OpenAIUsageStats;
}> {
  const { citations, instructions, input } = await buildGroundedPrompt({
    ...params,
    endpoint: "chat",
  });

  const conversation = await resolveOrCreateConversation({
    organizationId: params.organizationId,
    userId: params.userId,
    conversationId: params.conversationId,
    titleSeed: params.query,
    projectId: params.projectId,
    documentIds: params.documentIds,
  });

  const result = await generateResponseText({ instructions, input });

  await Message.create([
    {
      organizationId: params.organizationId,
      conversationId: conversation._id,
      senderType: "USER",
      authorId: params.userId,
      content: params.query,
    },
    {
      organizationId: params.organizationId,
      conversationId: conversation._id,
      senderType: "ASSISTANT",
      content: result.text,
      citations,
    },
  ]);

  conversation.updatedAt = new Date();
  await conversation.save();

  await recordAiUsage({
    organizationId: params.organizationId,
    userId: params.userId,
    endpoint: "chat",
    modelName: result.model,
    ...result.usage,
  });

  return {
    conversationId: conversation._id.toString(),
    answer: result.text,
    citations,
    usage: result.usage,
  };
}

export async function runChatStream(params: {
  organizationId: string;
  userId: string;
  role: string;
  query: string;
  conversationId?: string;
  projectId?: string;
  documentIds?: string[];
  onEvent: (event: Record<string, unknown>) => void;
}): Promise<void> {
  const { citations, instructions, input } = await buildGroundedPrompt({
    organizationId: params.organizationId,
    userId: params.userId,
    role: params.role,
    query: params.query,
    projectId: params.projectId,
    documentIds: params.documentIds,
    endpoint: "chat/stream",
  });

  const conversation = await resolveOrCreateConversation({
    organizationId: params.organizationId,
    userId: params.userId,
    conversationId: params.conversationId,
    titleSeed: params.query,
    projectId: params.projectId,
    documentIds: params.documentIds,
  });

  await Message.create({
    organizationId: params.organizationId,
    conversationId: conversation._id,
    senderType: "USER",
    authorId: params.userId,
    content: params.query,
  });

  params.onEvent({ type: "session", conversationId: conversation._id.toString() });
  params.onEvent({ type: "citations", citations });

  const result = await streamResponseText({
    instructions,
    input,
    onDelta: (token) => params.onEvent({ type: "token", token }),
  });

  await Message.create({
    organizationId: params.organizationId,
    conversationId: conversation._id,
    senderType: "ASSISTANT",
    content: result.text,
    citations,
  });

  conversation.updatedAt = new Date();
  await conversation.save();

  await recordAiUsage({
    organizationId: params.organizationId,
    userId: params.userId,
    endpoint: "chat/stream",
    modelName: result.model,
    ...result.usage,
  });

  params.onEvent({ type: "usage", usage: result.usage });
  params.onEvent({ type: "done" });
}

export async function askDocuments(params: {
  organizationId: string;
  userId: string;
  role: string;
  query: string;
  documentIds?: string[];
  projectId?: string;
}) {
  const { citations, instructions, input } = await buildGroundedPrompt({
    ...params,
    includeWorkspaceContext: false,
    endpoint: "documents/ask",
  });

  const result = await generateResponseText({ instructions, input });

  await recordAiUsage({
    organizationId: params.organizationId,
    userId: params.userId,
    endpoint: "documents/ask",
    modelName: result.model,
    ...result.usage,
  });

  return {
    answer: result.text,
    citations,
    usage: result.usage,
  };
}

export async function listUserConversations(organizationId: string, userId: string) {
  const convs = await Conversation.find({ organizationId, userId })
    .select("title projectId updatedAt createdAt")
    .sort({ updatedAt: -1 })
    .limit(25)
    .lean();

  const convIds = convs.map((c) => c._id);
  const msgs = await Message.find({
    organizationId,
    conversationId: { $in: convIds },
  })
    .sort({ createdAt: 1 })
    .lean();

  const msgMap = new Map<string, Array<{ role: string; content: string; citations?: unknown[] }>>();
  for (const m of msgs) {
    const cid = m.conversationId!.toString();
    if (!msgMap.has(cid)) msgMap.set(cid, []);
    msgMap.get(cid)!.push({
      role: m.senderType === "USER" ? "user" : "assistant",
      content: m.content,
      citations: m.citations,
    });
  }

  return convs.map((c) => ({
    ...c,
    id: c._id.toString(),
    messages: msgMap.get(c._id.toString()) ?? [],
  }));
}

export async function getAiUsageSummary(organizationId: string, userId: string) {
  const [sub, orgStats, userStats, recent] = await Promise.all([
    Subscription.findOne({ organizationId }).lean(),
    AiUsage.aggregate([
      { $match: { organizationId: new (await import("mongoose")).default.Types.ObjectId(organizationId) } },
      {
        $group: {
          _id: null,
          totalRequests: { $sum: 1 },
          totalTokens: { $sum: "$totalTokens" },
          inputTokens: { $sum: "$inputTokens" },
          outputTokens: { $sum: "$outputTokens" },
        },
      },
    ]),
    AiUsage.aggregate([
      {
        $match: {
          organizationId: new (await import("mongoose")).default.Types.ObjectId(organizationId),
          userId: new (await import("mongoose")).default.Types.ObjectId(userId),
        },
      },
      {
        $group: {
          _id: null,
          totalRequests: { $sum: 1 },
          totalTokens: { $sum: "$totalTokens" },
        },
      },
    ]),
    AiUsage.find({ organizationId })
      .sort({ createdAt: -1 })
      .limit(15)
      .select("endpoint modelName inputTokens outputTokens totalTokens createdAt userId")
      .lean(),
  ]);

  const plan = sub?.plan ?? "FREE";
  return {
    status: getOpenAIConfigStatus(),
    plan,
    monthlyLimit: PLAN_LIMITS[plan].maxAiRequestsPerMonth,
    monthlyUsed: sub?.aiRequestsThisMonth ?? 0,
    organizationTotals: orgStats[0] ?? {
      totalRequests: 0,
      totalTokens: 0,
      inputTokens: 0,
      outputTokens: 0,
    },
    userTotals: userStats[0] ?? { totalRequests: 0, totalTokens: 0 },
    recentUsage: recent,
  };
}
