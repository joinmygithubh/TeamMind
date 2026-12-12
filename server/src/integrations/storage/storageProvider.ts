import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "fs/promises";
import path from "path";
import { env } from "../../config/env.js";

export interface StoredFileResult {
  storageKey: string;
  provider: "local" | "s3" | "cloudinary";
  url?: string;
}

export interface StorageProvider {
  upload(params: { key: string; buffer: Buffer; mimeType: string }): Promise<StoredFileResult>;
  getBuffer(storageKey: string): Promise<Buffer>;
  getSignedDownloadUrl?(storageKey: string): Promise<string | null>;
  delete(storageKey: string): Promise<void>;
}

class LocalStorageProvider implements StorageProvider {
  private rootDir = path.resolve(process.cwd(), env.LOCAL_UPLOAD_DIR);

  private safePath(key: string): string {
    const normalized = key.replace(/^(\.\.(\/|\\|$))+/, "").replace(/[^a-zA-Z0-9._\-/]/g, "_");
    const target = path.resolve(this.rootDir, normalized);
    if (!target.startsWith(this.rootDir)) {
      throw new Error("Invalid storage path");
    }
    return target;
  }

  async upload(params: { key: string; buffer: Buffer; mimeType: string }): Promise<StoredFileResult> {
    const fullPath = this.safePath(params.key);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, params.buffer);
    return { storageKey: params.key, provider: "local" };
  }

  async getBuffer(storageKey: string): Promise<Buffer> {
    return fs.readFile(this.safePath(storageKey));
  }

  async delete(storageKey: string): Promise<void> {
    await fs.unlink(this.safePath(storageKey)).catch(() => undefined);
  }
}

class S3StorageProvider implements StorageProvider {
  private client = new S3Client({
    region: env.AWS_REGION,
    credentials:
      env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
        ? { accessKeyId: env.AWS_ACCESS_KEY_ID, secretAccessKey: env.AWS_SECRET_ACCESS_KEY }
        : undefined,
  });

  async upload(params: { key: string; buffer: Buffer; mimeType: string }): Promise<StoredFileResult> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: env.AWS_BUCKET_NAME,
        Key: params.key,
        Body: params.buffer,
        ContentType: params.mimeType,
      })
    );
    return { storageKey: params.key, provider: "s3" };
  }

  async getBuffer(storageKey: string): Promise<Buffer> {
    const res = await this.client.send(
      new GetObjectCommand({ Bucket: env.AWS_BUCKET_NAME, Key: storageKey })
    );
    const bytes = await res.Body?.transformToByteArray();
    return Buffer.from(bytes ?? []);
  }

  async getSignedDownloadUrl(storageKey: string): Promise<string> {
    return getSignedUrl(
      this.client,
      new GetObjectCommand({ Bucket: env.AWS_BUCKET_NAME, Key: storageKey }),
      { expiresIn: 300 }
    );
  }

  async delete(storageKey: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({ Bucket: env.AWS_BUCKET_NAME, Key: storageKey })
    );
  }
}

export function createStorageProvider(): StorageProvider {
  if (env.STORAGE_PROVIDER === "s3" && env.AWS_BUCKET_NAME) {
    return new S3StorageProvider();
  }
  return new LocalStorageProvider();
}

export const storageProvider = createStorageProvider();
