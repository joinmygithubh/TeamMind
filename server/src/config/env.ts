import dotenv from "dotenv";
import path from "path";
import { z } from "zod";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), "../.env") });

const envSchema = z.object({
  PORT: z.coerce.number().default(5000),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGODB_URI: z.string().default("mongodb://127.0.0.1:27017/teammind"),
  JWT_ACCESS_SECRET: z.string().default("dev-access-secret-change-in-production-32chars"),
  JWT_REFRESH_SECRET: z.string().default("dev-refresh-secret-change-in-production-32chars"),
  CLIENT_URL: z.string().default("http://localhost:5173"),
  REDIS_URL: z.string().default(""),
  OPENAI_API_KEY: z.string().default(""),
  OPENAI_MODEL: z.string().default("gpt-4o-mini"),
  OPENAI_EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  EMBEDDING_DIMENSION: z.coerce.number().default(1536),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().default(1200),
  STRIPE_SECRET_KEY: z.string().default(""),
  STRIPE_WEBHOOK_SECRET: z.string().default(""),
  STRIPE_PRICE_PRO: z.string().default("price_pro_test"),
  STRIPE_PRICE_BUSINESS: z.string().default("price_business_test"),
  STORAGE_PROVIDER: z.enum(["local", "s3", "cloudinary"]).default("local"),
  LOCAL_UPLOAD_DIR: z.string().default("./uploads"),
  AWS_ACCESS_KEY_ID: z.string().default(""),
  AWS_SECRET_ACCESS_KEY: z.string().default(""),
  AWS_REGION: z.string().default("us-east-1"),
  AWS_BUCKET_NAME: z.string().default(""),
  CLOUDINARY_CLOUD_NAME: z.string().default(""),
  CLOUDINARY_API_KEY: z.string().default(""),
  CLOUDINARY_API_SECRET: z.string().default(""),
  GOOGLE_CLIENT_ID: z.string().default(""),
  GOOGLE_CLIENT_SECRET: z.string().default(""),
  SMTP_HOST: z.string().default(""),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().default(""),
  SMTP_PASS: z.string().default(""),
  EMAIL_FROM: z.string().default("noreply@teammind.dev"),
  SENTRY_DSN: z.string().default(""),
  LOG_LEVEL: z.string().default("info"),
});

export const env = envSchema.parse(process.env);
