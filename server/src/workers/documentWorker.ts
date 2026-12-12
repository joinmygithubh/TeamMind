import { Worker } from "bullmq";
import { logger } from "../config/logger.js";
import { getRedisClient, isRedisAvailable } from "../config/redis.js";
import { llmProvider } from "../integrations/ai/llmProvider.js";
import { storageProvider } from "../integrations/storage/storageProvider.js";
import type { DocumentProcessingJobData } from "../jobs/queues.js";
import { DocumentChunk, DocumentModel } from "../modules/documents/document.model.js";
import { chunkText, extractTextFromBuffer } from "../modules/documents/textExtractor.js";
import { createNotification } from "../modules/notifications/notification.service.js";
import { emitToOrg } from "../sockets/socketServer.js";

export async function processDocumentJob(data: DocumentProcessingJobData): Promise<void> {
  const doc = await DocumentModel.findOne({
    _id: data.documentId,
    organizationId: data.organizationId,
  });
  if (!doc) return;

  doc.status = "PROCESSING";
  doc.processingError = undefined;
  await doc.save();

  emitToOrg(data.organizationId, "document:status", {
    documentId: doc._id.toString(),
    status: "PROCESSING",
  });

  try {
    let text = doc.extractedText;
    if (!text) {
      const buffer = await storageProvider.getBuffer(doc.storageKey);
      text = await extractTextFromBuffer(buffer, doc.mimeType, doc.fileName);
      doc.extractedText = text;
    }

    const chunks = chunkText(text);
    const vectors = chunks.length > 0 ? await llmProvider.embedTexts(chunks.map((c) => c.content)) : [];

    await DocumentChunk.deleteMany({
      organizationId: data.organizationId,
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

    doc.status = "INDEXED";
    doc.chunkCount = chunks.length;
    doc.indexedAt = new Date();
    await doc.save();

    emitToOrg(data.organizationId, "document:status", {
      documentId: doc._id.toString(),
      status: "INDEXED",
      chunkCount: chunks.length,
    });

    await createNotification({
      organizationId: data.organizationId,
      userId: doc.uploadedById.toString(),
      type: "DOCUMENT_INDEXED",
      title: "Document indexed for AI",
      body: `"${doc.title}" finished processing (${chunks.length} vector chunks).`,
      link: "/documents",
    });
  } catch (err) {
    doc.status = "FAILED";
    doc.processingError = err instanceof Error ? err.message : "Processing failed";
    await doc.save();

    emitToOrg(data.organizationId, "document:status", {
      documentId: doc._id.toString(),
      status: "FAILED",
      error: doc.processingError,
    });
    logger.error({ err, documentId: doc._id.toString() }, "Document worker failed");
  }
}

export function startDocumentWorker(): Worker<DocumentProcessingJobData> | null {
  const redis = getRedisClient();
  if (!redis || !isRedisAvailable()) return null;

  const worker = new Worker<DocumentProcessingJobData>(
    "document-processing",
    async (job) => {
      await processDocumentJob(job.data);
    },
    { connection: redis, concurrency: 3 }
  );

  worker.on("failed", (job, err) => {
    logger.error({ jobId: job?.id, err }, "BullMQ document worker job failed");
  });

  return worker;
}
