
import crypto from "crypto";
import { env } from "../../config/env.js";

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMProvider {
  embedTexts(texts: string[]): Promise<number[][]>;
  complete(messages: LLMMessage[]): Promise<string>;
  stream(
    messages: LLMMessage[],
    onToken: (token: string) => void
  ): Promise<string>;
}

/**
 * Generate deterministic embeddings for mock/fallback mode.
 */
export function deterministicEmbedding(
  text: string,
  dim = env.EMBEDDING_DIMENSION
): number[] {
  if (!Number.isInteger(dim) || dim <= 0) {
    throw new Error("Embedding dimension must be a positive integer.");
  }

  const vec = new Array<number>(dim).fill(0);

  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  for (const token of tokens) {
    const hash = crypto.createHash("sha256").update(token).digest();

    for (let i = 0; i < 4; i++) {
      const idx =
        ((hash[i * 2] << 8) | hash[i * 2 + 1]) % dim;

      const sign = hash[8 + i] % 2 === 0 ? 1 : -1;

      vec[idx] += sign;
    }
  }

  const norm =
    Math.sqrt(vec.reduce((sum, value) => sum + value * value, 0)) || 1;

  return vec.map((value) => Number((value / norm).toFixed(6)));
}

/**
 * Calculate cosine similarity between two vectors.
 */
export function cosineSimilarity(
  a: number[],
  b: number[]
): number {
  if (a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);

  return denominator === 0 ? 0 : dot / denominator;
}

/**
 * Mock AI provider.
 * Used when OPENAI_API_KEY is not configured.
 */
class MockAIProvider implements LLMProvider {
  async embedTexts(texts: string[]): Promise<number[][]> {
    return texts.map((text) => deterministicEmbedding(text));
  }

  async complete(messages: LLMMessage[]): Promise<string> {
    const userMsg =
      [...messages]
        .reverse()
        .find((message) => message.role === "user")?.content ?? "";

    const hasContext = userMsg.includes("<retrieved_context>");

    if (!hasContext) {
      return "Structured workspace response generated based on your request.";
    }

    const sourceMatches = [
      ...userMsg.matchAll(
        /<source index="(\d+)" title="([^"]+)">([\s\S]*?)<\/source>/g
      ),
    ];

    if (sourceMatches.length === 0) {
      return "I could not find relevant information in your authorized workspace documents or records. Please upload or select relevant documents and try again.";
    }

    const bullets = sourceMatches.slice(0, 3).map((match) => {
      const index = match[1];
      const title = match[2];
      const body = match[3].replace(/\s+/g, " ").trim().slice(0, 180);

      return `- **${title}** [${index}]: ${body}${
        match[3].length > 180 ? "..." : ""
      }`;
    });

    return [
      "Here is what I found in your organization's authorized workspace context:",
      "",
      ...bullets,
      "",
      "Sources are cited inline above. Let me know if you want to convert any action items into tasks.",
    ].join("\n");
  }

  async stream(
    messages: LLMMessage[],
    onToken: (token: string) => void
  ): Promise<string> {
    const full = await this.complete(messages);
    const words = full.split(" ");

    for (let i = 0; i < words.length; i++) {
      const chunk = words[i] + (i < words.length - 1 ? " " : "");

      onToken(chunk);

      await new Promise((resolve) => setTimeout(resolve, 8));
    }

    return full;
  }
}

/**
 * OpenAI provider.
 */
class OpenAIProvider implements LLMProvider {
  private get authorizationHeader(): string {
    const apiKey = env.OPENAI_API_KEY.trim();

    if (!apiKey) {
      throw new Error("OPENAI_API_KEY is not configured.");
    }

    return `Bearer ${apiKey}`;
  }

  /**
   * Generate embeddings using OpenAI.
   */
  async embedTexts(texts: string[]): Promise<number[][]> {
    if (!texts.length) {
      return [];
    }

    const response = await fetch(
      "https://api.openai.com/v1/embeddings",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: this.authorizationHeader,
        },
        body: JSON.stringify({
          model: env.OPENAI_EMBEDDING_MODEL,
          input: texts,
          dimensions: env.EMBEDDING_DIMENSION,
        }),
      }
    );

    if (!response.ok) {
      const errorBody = await response.text();

      throw new Error(
        `OpenAI embedding error (${response.status}): ${errorBody}`
      );
    }

    const result = (await response.json()) as {
      data: Array<{
        embedding: number[];
        index: number;
      }>;
    };

    return result.data
      .sort((a, b) => a.index - b.index)
      .map((item) => item.embedding);
  }

  /**
   * Generate a normal chat completion.
   */
  async complete(messages: LLMMessage[]): Promise<string> {
    const response = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: this.authorizationHeader,
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL,
          messages,
          temperature: 0.2,
          max_tokens: env.AI_MAX_OUTPUT_TOKENS,
        }),
      }
    );

    if (!response.ok) {
      const errorBody = await response.text();

      throw new Error(
        `OpenAI completion error (${response.status}): ${errorBody}`
      );
    }

    const result = (await response.json()) as {
      choices: Array<{
        message: {
          content: string | null;
        };
      }>;
    };

    return result.choices[0]?.message?.content ?? "";
  }

  /**
   * Stream chat completion tokens from OpenAI.
   */
  async stream(
    messages: LLMMessage[],
    onToken: (token: string) => void
  ): Promise<string> {
    const response = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: this.authorizationHeader,
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL,
          messages,
          temperature: 0.2,
          max_tokens: env.AI_MAX_OUTPUT_TOKENS,
          stream: true,
        }),
      }
    );

    if (!response.ok || !response.body) {
      const errorBody = await response.text();

      throw new Error(
        `OpenAI stream error (${response.status}): ${errorBody}`
      );
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = "";
    let full = "";
    let streamFinished = false;

    while (!streamFinished) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");

      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) {
          continue;
        }

        const payload = line.slice(6).trim();

        if (payload === "[DONE]") {
          streamFinished = true;
          break;
        }

        try {
          const parsed = JSON.parse(payload) as {
            choices: Array<{
              delta: {
                content?: string;
              };
            }>;
          };

          const token = parsed.choices[0]?.delta?.content;

          if (token) {
            full += token;
            onToken(token);
          }
        } catch {
          // Ignore malformed SSE messages.
        }
      }
    }

    return full;
  }
}

/**
 * Select the AI provider.
 *
 * OpenAI is used when an API key is configured.
 * Otherwise, the mock provider is used.
 */
export function createLLMProvider(): LLMProvider {
  if (env.OPENAI_API_KEY.trim()) {
    return new OpenAIProvider();
  }

  return new MockAIProvider();
}

export const llmProvider = createLLMProvider();
