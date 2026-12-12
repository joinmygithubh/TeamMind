import { DocumentChunk, type IDocumentRecord } from "../../modules/documents/document.model.js";
import { chunkText } from "../../modules/documents/textExtractor.js";
import { AiUsage } from "./aiUsage.model.js";
import { createEmbeddings } from "./openaiProvider.js";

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

export async function generateEmbeddings(
  texts: string[],
  usageCtx?: { organizationId: string; userId: string; endpoint: string }
): Promise<number[][]> {
  const result = await createEmbeddings(texts);
  if (usageCtx) {
    await AiUsage.create({
      organizationId: usageCtx.organizationId,
      userId: usageCtx.userId,
      endpoint: usageCtx.endpoint,
      modelName: result.model,
      inputTokens: result.usage.inputTokens,
      outputTokens: 0,
      totalTokens: result.usage.totalTokens,
    });
  }
  return result.embeddings;
}

export async function generateQueryEmbedding(
  query: string,
  usageCtx?: { organizationId: string; userId: string; endpoint: string }
): Promise<number[]> {
  const [vector] = await generateEmbeddings([query], usageCtx);
  return vector;
}

export async function indexDocumentChunks(
  doc: IDocumentRecord,
  text: string
): Promise<number> {
  const chunks = chunkText(text, 700, 120);
  const vectors =
    chunks.length > 0
      ? await generateEmbeddings(
          chunks.map((c) => c.content),
          {
            organizationId: doc.organizationId.toString(),
            userId: doc.uploadedById.toString(),
            endpoint: "embeddings/index",
          }
        )
      : [];

  await DocumentChunk.deleteMany({
    organizationId: doc.organizationId,
    documentId: doc._id,
  });

  if (chunks.length > 0) {
    await DocumentChunk.insertMany(
      chunks.map((chunk, i) => ({
        organizationId: doc.organizationId,
        documentId: doc._id,
        projectId: doc.projectId,
        documentTitle: doc.title,
        chunkIndex: chunk.index,
        content: chunk.content,
        tokenEstimate: chunk.tokenEstimate,
        embedding: vectors[i],
        accessLevel: doc.accessLevel,
        allowedUserIds: doc.allowedUserIds,
      }))
    );
  }

  return chunks.length;
}
