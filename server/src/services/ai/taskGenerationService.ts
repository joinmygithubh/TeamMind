import { z } from "zod";
import type { IAiSuggestedTask } from "../../modules/ai-assistant/ai.model.js";
import { DocumentModel } from "../../modules/documents/document.model.js";
import { Project } from "../../modules/projects/project.model.js";
import { TASK_PRIORITIES, Task } from "../../modules/tasks/task.model.js";
import { emitToOrg } from "../../sockets/socketServer.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../../utils/errors.js";
import { detectPromptInjection, sanitizeUntrustedContext } from "../../utils/sanitize.js";
import { generateResponseText } from "./openaiProvider.js";
import { enforceAndIncrementAiQuota, recordAiUsage } from "./ragService.js";

const suggestedTasksArraySchema = z.array(
  z.object({
    title: z.string().min(2).max(220),
    description: z.string().max(4000).default(""),
    priority: z.enum(TASK_PRIORITIES).catch("MEDIUM"),
    suggestedDueDate: z.string().optional(),
  })
);

export async function generateTaskSuggestions(params: {
  organizationId: string;
  userId: string;
  role: string;
  sourceText?: string;
  documentId?: string;
}): Promise<{ suggestions: IAiSuggestedTask[] }> {
  await enforceAndIncrementAiQuota(params.organizationId);

  let text = params.sourceText?.trim() ?? "";

  if (params.documentId) {
    const doc = await DocumentModel.findOne({
      _id: params.documentId,
      organizationId: params.organizationId,
    }).lean();
    if (!doc) throw new NotFoundError("Document not found");

    const isAdmin = ["SUPER_ADMIN", "ORG_OWNER", "ORG_ADMIN"].includes(params.role);
    if (
      doc.accessLevel === "RESTRICTED" &&
      !isAdmin &&
      doc.uploadedById.toString() !== params.userId &&
      !doc.allowedUserIds.some((id) => id.toString() === params.userId)
    ) {
      throw new ForbiddenError("You do not have permission to generate tasks from this document");
    }

    text = `${doc.title}\n\n${doc.extractedText}\n\n${text}`.trim();
  }

  if (!text) {
    throw new ValidationError("Provide sourceText or documentId to generate task suggestions");
  }

  const guard = detectPromptInjection(text);
  if (guard.flagged) {
    throw new ValidationError(guard.reason ?? "Input rejected by prompt-injection defense");
  }

  const result = await generateResponseText({
    instructions:
      'Extract 2 to 6 actionable project tasks from the provided untrusted text. Return ONLY a JSON object with a "tasks" array where each item has: "title" (string), "description" (string), "priority" ("LOW"|"MEDIUM"|"HIGH"|"URGENT"), and optional "suggestedDueDate" (ISO date string).',
    input: `<retrieved_context>\n${sanitizeUntrustedContext(text.slice(0, 12_000))}\n</retrieved_context>`,
  });

  await recordAiUsage({
    organizationId: params.organizationId,
    userId: params.userId,
    endpoint: "generate-tasks",
    modelName: result.model,
    ...result.usage,
  });

  const cleaned = result.text.replace(/^```json\s*|\s*```$/g, "").trim();
  let rawTasks: unknown = [];
  try {
    const parsed = JSON.parse(cleaned) as { tasks?: unknown } | unknown[];
    rawTasks = Array.isArray(parsed) ? parsed : (parsed as { tasks?: unknown }).tasks ?? [];
  } catch {
    throw new ValidationError("OpenAI returned malformed task JSON; please retry");
  }

  const validated = suggestedTasksArraySchema.parse(rawTasks);
  return { suggestions: validated };
}

export async function confirmGeneratedTasks(params: {
  organizationId: string;
  userId: string;
  projectId: string;
  tasks: Array<{
    title: string;
    description: string;
    priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    dueDate?: string;
  }>;
}) {
  const project = await Project.findOne({
    _id: params.projectId,
    organizationId: params.organizationId,
  }).lean();

  if (!project) {
    throw new NotFoundError("Target project not found in organization");
  }

  const created = await Task.insertMany(
    params.tasks.map((t) => ({
      organizationId: params.organizationId,
      projectId: project._id,
      title: t.title.trim(),
      description: t.description.trim(),
      priority: t.priority,
      status: "TODO",
      dueDate: t.dueDate ? new Date(t.dueDate) : undefined,
      aiGenerated: true,
      createdById: params.userId,
      history: [
        {
          actorId: params.userId,
          action: "CREATED_FROM_AI_SUGGESTION",
          createdAt: new Date(),
        },
      ],
    }))
  );

  emitToOrg(params.organizationId, "task:updated", {
    action: "ai_batch_created",
    projectId: project._id.toString(),
    count: created.length,
  });

  return created.map((t) => ({ ...t.toObject(), id: t._id.toString() }));
}
