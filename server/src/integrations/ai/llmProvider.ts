import crypto from "crypto";
import { env } from "../../config/env.js";

export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface LLMProvider {
  embedTexts(texts: string[]): Promise<number[][]>;
  complete(messages: LLMMessage[]): Promise<string>;
  stream(messages: LLMMessage[], onToken: (token: string) => void): Promise<string>;
}

export function deterministicEmbedding(text: string, dim = env.EMBEDDING_DIMENSION): number[] {
  const vec = new Array<number>(dim).fill(0);
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  for (const token of tokens) {
    const hash = crypto.createHash("sha256").update(token).digest();
    for (let i = 0; i < 4; i++) {
      const idx = ((hash[i * 2] << 8) | hash[i * 2 + 1]) % dim;
      const sign = hash[8 + i] % 2 === 0 ? 1 : -1;
      vec[idx] += sign;
    }
  }

  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

class MockAIProvider implements LLMProvider {
  async embedTexts(texts: string[]): Promise<number[][]> {
    return texts.map((t) => deterministicEmbedding(t));
  }

  async complete(messages: LLMMessage[]): Promise<string> {
    const userMsg = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
    const hasContext = userMsg.includes("<retrieved_context>");
    if (!hasContext) {
      return "Structured workspace response generated based on your request.";
    }

    const sourceMatches = [...userMsg.matchAll(/<source index="(\d+)" title="([^"]+)">([\s\S]*?)<\/source>/g)];
    if (sourceMatches.length === 0) {
      return "I could not find relevant information in your authorized workspace documents or records. Please upload or select relevant documents and try again.";
    }

    const bullets = sourceMatches.slice(0, 3).map((m) => {
      const idx = m[1];
      const title = m[2];
      const body = m[3].replace(/\s+/g, " ").trim().slice(0, 180);
      return `- **${title}** [${idx}]: ${body}${m[3].length > 180 ? "..." : ""}`;
    });

    return [
      "Here is what I found in your organization's authorized workspace context:",
      "",
      ...bullets,
      "",
      "Sources are cited inline above. Let me know if you want to convert any action items into tasks.",
    ].join("\n");
  }

  async stream(messages: LLMMessage[], onToken: (token: string) => void): Promise<string> {
    const full = await this.complete(messages);
    const words = full.split(" ");
    for (let i = 0; i < words.length; i++) {
      const chunk = words[i] + (i < words.length - 1 ? " " : "");
      onToken(chunk);
      await new Promise((r) => setTimeout(r, 8));
    }
    return full;
  }
}

class OpenAIProvider implements LLMProvider {
  async embedTexts(texts: string[]): Promise<number[][]> {
    if (!texts.length) return [];
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.EMBEDDING_MODEL,
        input: texts,
        dimensions: env.EMBEDDING_DIMENSION,
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI embedding error (${res.status})`);
    }
    const json = (await res.json()) as { data: Array<{ embedding: number[] }> };
    return json.data.map((d) => d.embedding);
  }

  async complete(messages: LLMMessage[]): Promise<string> {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.LLM_MODEL,
        messages,
        temperature: 0.2,
      }),
    });
    if (!res.ok) {
      throw new Error(`OpenAI completion error (${res.status})`);
    }
    const json = (await res.json()) as {
      choices: Array<{ message: { content: string } }>;
    };
    return json.choices[0]?.message?.content ?? "";
  }

  async stream(messages: LLMMessage[], onToken: (token: string) => void): Promise<string> {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: env.LLM_MODEL,
        messages,
        temperature: 0.2,
        stream: true,
      }),
    });
    if (!res.ok || !res.body) {
      throw new Error(`OpenAI stream error (${res.status})`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let full = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const payload = line.slice(6).trim();
        if (payload === "[DONE]") break;
        try {
          const parsed = JSON.parse(payload) as {
            choices: Array<{ delta: { content?: string } }>;
          };
          const token = parsed.choices[0]?.delta?.content;
          if (token) {
            full += token;
            onToken(token);
          }
        } catch {
          // Skip malformed SSE line
        }
      }
    }
    return full;
  }
}

export function createLLMProvider(): LLMProvider {
  if (env.LLM_PROVIDER === "openai" && env.LLM_API_KEY) {
    return new OpenAIProvider();
  }
  return new MockAIProvider();
}

export const llmProvider = createLLMProvider();
