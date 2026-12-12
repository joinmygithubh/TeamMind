import OpenAI from "openai";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/errors.js";

export interface OpenAIUsageStats {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}

export interface OpenAIConfigStatus {
  configured: boolean;
  model: string;
  embeddingModel: string;
  embeddingDimension: number;
}

export interface OpenAIClientLike {
  responses: {
    create: (params: Record<string, unknown>) => Promise<unknown>;
  };
  embeddings: {
    create: (params: Record<string, unknown>) => Promise<{
      data: Array<{ embedding: number[] }>;
      usage?: { prompt_tokens?: number; total_tokens?: number };
    }>;
  };
}

let customClientFactory: ((apiKey: string) => OpenAIClientLike) | null = null;

export function setOpenAIClientFactoryForTests(
  factory: ((apiKey: string) => OpenAIClientLike) | null
): void {
  customClientFactory = factory;
}

export function getOpenAIApiKey(): string {
  return (process.env.OPENAI_API_KEY ?? env.OPENAI_API_KEY ?? "").trim();
}

export function getOpenAIModel(): string {
  return (process.env.OPENAI_MODEL ?? env.OPENAI_MODEL ?? "gpt-4o-mini").trim() || "gpt-4o-mini";
}

export function getOpenAIEmbeddingModel(): string {
  return (
    (process.env.OPENAI_EMBEDDING_MODEL ?? env.OPENAI_EMBEDDING_MODEL ?? "text-embedding-3-small").trim() ||
    "text-embedding-3-small"
  );
}

export function getEmbeddingDimension(): number {
  const model = getOpenAIEmbeddingModel();
  if (model === "text-embedding-3-large") return 3072;
  if (model === "text-embedding-3-small") return 1536;
  return Number(process.env.EMBEDDING_DIMENSION ?? env.EMBEDDING_DIMENSION ?? 1536);
}

export function getOpenAIConfigStatus(): OpenAIConfigStatus {
  return {
    configured: Boolean(getOpenAIApiKey()),
    model: getOpenAIModel(),
    embeddingModel: getOpenAIEmbeddingModel(),
    embeddingDimension: getEmbeddingDimension(),
  };
}

export function assertOpenAIConfigured(): string {
  const apiKey = getOpenAIApiKey();
  if (!apiKey) {
    throw new AppError(
      "OpenAI API key is not configured on the server. Set OPENAI_API_KEY in server/.env.",
      503,
      "AI_NOT_CONFIGURED"
    );
  }
  return apiKey;
}

export function createOpenAIClient(): OpenAIClientLike {
  const apiKey = assertOpenAIConfigured();
  if (customClientFactory) {
    return customClientFactory(apiKey);
  }
  return new OpenAI({ apiKey }) as unknown as OpenAIClientLike;
}

export function mapOpenAIError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  const status = (err as { status?: number })?.status;
  const code = (err as { code?: string })?.code;
  const message = err instanceof Error ? err.message : "OpenAI request failed";

  if (status === 401 || code === "invalid_api_key") {
    return new AppError(
      "OpenAI authentication failed. Check OPENAI_API_KEY.",
      502,
      "AI_INVALID_CREDENTIALS"
    );
  }
  if (status === 429) {
    return new AppError(
      "OpenAI rate limit or quota exceeded. Please try again shortly.",
      429,
      "AI_UPSTREAM_RATE_LIMIT"
    );
  }
  return new AppError(`OpenAI service error: ${message}`, 502, "AI_UPSTREAM_ERROR");
}

export async function generateResponseText(params: {
  instructions: string;
  input: string;
  maxOutputTokens?: number;
}): Promise<{ text: string; model: string; usage: OpenAIUsageStats }> {
  const client = createOpenAIClient();
  const model = getOpenAIModel();
  const maxOutputTokens = params.maxOutputTokens ?? env.AI_MAX_OUTPUT_TOKENS;

  try {
    const response = (await client.responses.create({
      model,
      instructions: params.instructions,
      input: params.input,
      max_output_tokens: maxOutputTokens,
    })) as {
      output_text?: string;
      usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number };
    };

    const text = (response.output_text ?? "").trim();
    const inputTokens = response.usage?.input_tokens ?? 0;
    const outputTokens = response.usage?.output_tokens ?? 0;
    const totalTokens = response.usage?.total_tokens ?? inputTokens + outputTokens;

    return {
      text,
      model,
      usage: { inputTokens, outputTokens, totalTokens },
    };
  } catch (err) {
    throw mapOpenAIError(err);
  }
}

export async function streamResponseText(params: {
  instructions: string;
  input: string;
  maxOutputTokens?: number;
  onDelta: (delta: string) => void;
}): Promise<{ text: string; model: string; usage: OpenAIUsageStats }> {
  const client = createOpenAIClient();
  const model = getOpenAIModel();
  const maxOutputTokens = params.maxOutputTokens ?? env.AI_MAX_OUTPUT_TOKENS;

  try {
    const stream = (await client.responses.create({
      model,
      instructions: params.instructions,
      input: params.input,
      max_output_tokens: maxOutputTokens,
      stream: true,
    })) as AsyncIterable<{
      type: string;
      delta?: string;
      response?: {
        output_text?: string;
        usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number };
      };
    }>;

    let fullText = "";
    let usage: OpenAIUsageStats = { inputTokens: 0, outputTokens: 0, totalTokens: 0 };

    for await (const event of stream) {
      if (event.type === "response.output_text.delta" && event.delta) {
        fullText += event.delta;
        params.onDelta(event.delta);
      } else if (event.type === "response.completed" && event.response) {
        if (!fullText && event.response.output_text) {
          fullText = event.response.output_text;
          params.onDelta(fullText);
        }
        const u = event.response.usage;
        if (u) {
          usage = {
            inputTokens: u.input_tokens ?? 0,
            outputTokens: u.output_tokens ?? 0,
            totalTokens: u.total_tokens ?? (u.input_tokens ?? 0) + (u.output_tokens ?? 0),
          };
        }
      }
    }

    return { text: fullText.trim(), model, usage };
  } catch (err) {
    throw mapOpenAIError(err);
  }
}

export async function createEmbeddings(texts: string[]): Promise<{
  embeddings: number[][];
  model: string;
  usage: OpenAIUsageStats;
}> {
  if (texts.length === 0) {
    return {
      embeddings: [],
      model: getOpenAIEmbeddingModel(),
      usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 },
    };
  }

  const client = createOpenAIClient();
  const model = getOpenAIEmbeddingModel();

  try {
    const response = await client.embeddings.create({
      model,
      input: texts,
    });

    const inputTokens = response.usage?.prompt_tokens ?? 0;
    const totalTokens = response.usage?.total_tokens ?? inputTokens;

    return {
      embeddings: response.data.map((d) => d.embedding),
      model,
      usage: { inputTokens, outputTokens: 0, totalTokens },
    };
  } catch (err) {
    throw mapOpenAIError(err);
  }
}
