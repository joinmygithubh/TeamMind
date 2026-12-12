# TeamMind Architecture

```mermaid
flowchart TB
    Browser["React 19 + Vite + Tailwind + Zustand + TanStack Query (/client)"]
    Browser -->|REST + SSE + HTTP-only Cookie| API["Express.js + TypeScript REST API (/server)"]
    Browser <-->|JWT Auth + Tenant Rooms| Socket["Socket.IO Server"]

    API --> RBAC["6-Role RBAC & Tenant Isolation Middleware"]
    RBAC --> Mongo[("MongoDB Atlas / Mongoose ODM")]
    API --> Redis[("Redis Cache & Rate Limiter")]
    API --> BullMQ["BullMQ Document Processing Queue"]
    BullMQ --> Worker["Document Worker (PDF/DOCX/TXT/CSV -> Chunks -> Embeddings)"]
    Worker --> Storage["Storage Provider (Local / AWS S3)"]
    Worker --> LLM["Provider-Independent LLM & Embedding Layer"]
    Worker --> Mongo
    API --> RAG["RAG Pipeline ($vectorSearch + Cosine Fallback + Injection Defense)"]
    RAG --> LLM
    API --> Stripe["Payment Provider (Stripe Checkout + Webhooks)"]
    API --> Sentry["Pino Logger + Sentry"]
```

## Multi-Tenancy & Security Model

1. **In-Memory Access Token + HTTP-Only Refresh Cookie**: Access tokens expire in 15 minutes and remain in Zustand memory (never `localStorage`). Refresh tokens rotate on every `/api/v1/auth/refresh` call with family reuse detection.
2. **Backend-Enforced 6-Role RBAC**: `SUPER_ADMIN`, `ORG_OWNER`, `ORG_ADMIN`, `PROJECT_MANAGER`, `TEAM_MEMBER`, `VIEWER`. Every tenant route passes through `authenticate`, `requireOrgMember`, and `requirePermission`.
3. **Strict `organizationId` Isolation**: Every query and mutation on projects, tasks, documents, chunks, discussions, notifications, search, and AI conversations scopes by `req.organizationId!`.
4. **RAG Prompt-Injection Defense**:
   - User prompts are scanned against injection patterns.
   - Retrieved chunks are filtered by `organizationId` and document `accessLevel` (`ORG`, `PROJECT`, `RESTRICTED`).
   - Retrieved text is escaped and wrapped in `<retrieved_context>` XML boundaries.
   - AI task generation returns preview suggestions only; DB writes occur exclusively via `/api/v1/ai/confirm-tasks`.
