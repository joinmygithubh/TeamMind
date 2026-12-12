import { Queue } from "bullmq";
import { getRedisClient, isRedisAvailable } from "../config/redis.js";
import { logger } from "../config/logger.js";
import { processDocumentJob } from "../workers/documentWorker.js";

export interface DocumentProcessingJobData {
  documentId: string;
  organizationId: string;
}

let docQueue: Queue<DocumentProcessingJobData> | null = null;

export function getDocumentQueue(): Queue<DocumentProcessingJobData> | null {
  const redis = getRedisClient();
  if (!redis || !isRedisAvailable()) return null;
  if (!docQueue) {
    docQueue = new Queue<DocumentProcessingJobData>("document-processing", {
      connection: redis,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 50,
        removeOnFail: 50,
      },
    });
  }
  return docQueue;
}

export async function enqueueDocumentProcessing(data: DocumentProcessingJobData): Promise<void> {
  const queue = getDocumentQueue();
  if (queue) {
    await queue.add("process-document", data);
    logger.info({ documentId: data.documentId }, "Enqueued document processing job in BullMQ");
    return;
  }

  // Fallback: execute asynchronously in-process when Redis/BullMQ is not attached
  setImmediate(() => {
    processDocumentJob(data).catch((err) => {
      logger.error({ err, documentId: data.documentId }, "Inline document processing failed");
    });
  });
}
