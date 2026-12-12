# TeamMind REST & Socket.IO API Reference

Base URL: `/api/v1`

## Authentication (`/auth`)
- `POST /auth/register` — Register user, create default organization, issue JWT + refresh cookie.
- `POST /auth/login` — Authenticate credentials, issue JWT + refresh cookie.
- `POST /auth/refresh` — Rotate HTTP-only refresh token and issue new access token.
- `POST /auth/logout` — Revoke session and clear refresh cookie.
- `POST /auth/verify-email` — Verify email token.
- `POST /auth/forgot-password` / `POST /auth/reset-password` — Password reset flow.
- `POST /auth/google` — Google OAuth login.
- `GET /auth/sessions` / `DELETE /auth/sessions/:sessionId` — Manage active refresh sessions.

## Users (`/users`)
- `GET /users/me` / `PATCH /users/me` — Profile and notification preferences.
- `POST /users/me/avatar` — Multipart image upload.

## Organizations (`/organizations`)
- `GET /organizations` / `POST /organizations` — List user orgs / create organization.
- `PATCH /organizations/settings` — Update org name, description, settings (`org:settings`).
- `GET /organizations/members` / `PATCH /organizations/members/:id` / `DELETE /organizations/members/:id` — Manage members & roles.
- `POST /organizations/invitations` / `GET /organizations/invitations/me` / `POST /organizations/invitations/respond` — Team invitations.
- `GET /organizations/activity` — Organization audit log.

## Workspace (`/dashboard`, `/projects`, `/tasks`, `/documents`, `/discussions`, `/search`, `/notifications`, `/subscriptions`)
- All require `Authorization: Bearer <token>` and `x-organization-id: <orgId>`.
- `GET /dashboard?days=30&projectId=...` — Aggregated KPIs, charts, deadlines, recent docs, AI insights.
- `GET/POST /projects`, `GET/PATCH/DELETE /projects/:projectId` — Project lifecycle.
- `GET/POST /tasks`, `PATCH/DELETE /tasks/:taskId`, `POST /tasks/:taskId/comments` — Tasks & comments.
- `GET /documents`, `POST /documents/upload`, `POST /documents/text`, `GET /documents/:id/download`, `PATCH/DELETE /documents/:id` — Document management & BullMQ indexing.
- `GET/POST /discussions` — Channel & project discussions.
- `GET /search?q=...` — Tenant-scoped global search.
- `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`.
- `GET /subscriptions/overview`, `POST /subscriptions/checkout`, `POST /subscriptions/change-plan`, `POST /subscriptions/cancel`, `POST /subscriptions/webhook`.

## AI Assistant (`/ai`)
- `GET /ai/conversations` — User conversation history inside active org.
- `POST /ai/chat/stream` — Grounded SSE RAG stream (`session`, `citations`, `token`, `done`).
- `POST /ai/summarize-document` — Summarize a specific accessible document.
- `POST /ai/summarize-discussion` — Summarize channel/project discussions into decisions & action items.
- `POST /ai/suggest-tasks` — Generate structured task preview without writing to DB.
- `POST /ai/confirm-tasks` — Persist user-confirmed tasks to a target project.

## Socket.IO Events
- Client emits: `org:join`, `project:join`, `typing:start`, `typing:stop`
- Server emits: `presence:update`, `typing:update`, `task:updated`, `task:comment`, `project:updated`, `discussion:message`, `document:status`, `notification:new`
