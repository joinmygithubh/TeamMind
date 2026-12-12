# MongoDB Atlas Database Schema & Vector Search

All 17 Mongoose models enforce `ObjectId` relationships, performance indexes, and `organizationId` tenant isolation for organization-owned data.

## Collections & Models

1. **`User`** (`users`): `email` (unique), text index on `(name, email)`, password hash, email verification & reset token hashes, notification preferences.
2. **`RefreshToken`** (`refreshtokens`): `userId`, `familyId`, `tokenHash` (unique), `revokedAt`, `replacedByHash`, TTL index on `expiresAt`.
3. **`Organization`** (`organizations`): `slug` (unique), `ownerId`, `plan` (`FREE | PRO | BUSINESS`), `settings`.
4. **`OrganizationMember`** (`organizationmembers`): Unique compound index `(organizationId, userId)`, `role` (`SUPER_ADMIN | ORG_OWNER | ORG_ADMIN | PROJECT_MANAGER | TEAM_MEMBER | VIEWER`).
5. **`Invitation`** (`invitations`): `organizationId`, `email`, `role`, `tokenHash` (unique), `status`, `expiresAt`.
6. **`ActivityLog`** (`activitylogs`): `organizationId`, `actorId`, `action`, `targetType`, `targetId`, `metadata`, index `(organizationId, createdAt: -1)`.
7. **`Project`** (`projects`): `organizationId`, `name`, `status`, `priority`, `managerId`, `memberIds`, `deadline`, `progress`.
8. **`Task`** (`tasks`): `organizationId`, `projectId`, `title`, `status`, `priority`, `assigneeIds`, `dueDate`, `labels`, `history`, `aiGenerated`.
9. **`Comment`** (`comments`): `organizationId`, `targetType` (`TASK | DOCUMENT | DISCUSSION`), `targetId`, `authorId`, `body`, `mentionUserIds`.
10. **`Document`** (`documents`): `organizationId`, `projectId`, `folder`, `title`, `fileName`, `mimeType`, `sizeBytes`, `storageKey`, `extractedText`, `status`, `accessLevel`, `allowedUserIds`.
11. **`DocumentChunk`** (`documentchunks`): Unique `(organizationId, documentId, chunkIndex)`, `embedding: number[]` (384 dims default), `accessLevel`, `allowedUserIds`.
12. **`Discussion`** (`discussions`): `organizationId`, `projectId`, `channel`, `title`, `createdById`, `lastMessageAt`.
13. **`Message`** (`messages`): `organizationId`, `discussionId?`, `conversationId?`, `senderType` (`USER | ASSISTANT`), `authorId`, `content`, `citations[]`.
14. **`Conversation`** (`conversations`): `organizationId`, `userId`, `title`, `projectId?`, `documentIds[]`.
15. **`Notification`** (`notifications`): `organizationId`, `userId`, `type`, `title`, `body`, `readAt`.
16. **`Subscription`** (`subscriptions`): `organizationId` (unique), `plan`, `status`, `stripeCustomerId`, `stripeSubscriptionId`, `aiRequestsThisMonth`, `storageUsedBytes`.
17. **`Payment`** (`payments`): `organizationId`, `subscriptionId`, `plan`, `amountUsd`, `currency`, `status`, `provider`, `providerSessionId`.

## MongoDB Atlas Vector Search Index (`vector_index` on `documentchunks`)

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 384,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "organizationId"
    },
    {
      "type": "filter",
      "path": "projectId"
    }
  ]
}
```
