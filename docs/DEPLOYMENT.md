# TeamMind Deployment & Local Setup Guide

## 1. Local Windows Development (Node.js + npm)

1. Configure environment files:
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```
2. Set `MONGODB_URI` in `server/.env` to your MongoDB Atlas cluster URI (or local MongoDB server).
3. Install dependencies and start the backend (`http://localhost:5000`):
   ```bash
   cd server
   npm install
   npm run seed
   npm run dev
   ```
4. Install dependencies and start the frontend (`http://localhost:5173`):
   ```bash
   cd client
   npm install
   npm run dev
   ```

## 2. Production Hosting Checklist (Node.js + MongoDB Atlas)

1. **MongoDB Atlas**: Create a cluster, set `MONGODB_URI`, enable network access, and create the `vector_index` on `documentchunks` defined in `docs/DATABASE_SCHEMA.md`.
2. **JWT Secrets**: Generate strong 64-byte secrets for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.
3. **Storage**: Set `STORAGE_PROVIDER=s3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, and `AWS_BUCKET_NAME`.
4. **LLM Provider**: Set `LLM_PROVIDER=openai`, `LLM_API_KEY`, `LLM_MODEL`, and `EMBEDDING_MODEL`.
5. **Stripe**: Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`, and `STRIPE_PRICE_BUSINESS`, and configure Stripe webhooks to `/api/v1/subscriptions/webhook`.
6. **Build & Run**:
   - Backend: `cd server && npm install && npm run build && npm start`
   - Frontend: `cd client && npm install && npm run build` (serve `client/dist/` on Vercel, Netlify, or CloudFront/CDN).
7. **Observability**: Set `SENTRY_DSN` and collect Pino JSON logs from stdout.
