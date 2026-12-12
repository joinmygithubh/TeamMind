import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { connectDatabase, disconnectDatabase } from "../config/db.js";
import { logger } from "../config/logger.js";
import { llmProvider } from "../integrations/ai/llmProvider.js";
import { storageProvider } from "../integrations/storage/storageProvider.js";
import { Discussion } from "../modules/discussions/discussion.model.js";
import { Message } from "../modules/discussions/message.model.js";
import { DocumentChunk, DocumentModel } from "../modules/documents/document.model.js";
import { chunkText } from "../modules/documents/textExtractor.js";
import {
  ActivityLog,
  Organization,
  OrganizationMember,
} from "../modules/organizations/organization.model.js";
import { Project } from "../modules/projects/project.model.js";
import { Payment, Subscription } from "../modules/subscriptions/subscription.model.js";
import { Comment } from "../modules/tasks/comment.model.js";
import { Task } from "../modules/tasks/task.model.js";
import { User } from "../modules/users/user.model.js";

async function seed() {
  await connectDatabase();
  logger.info("Seeding TeamMind MongoDB database...");

  const passwordHash = await bcrypt.hash("TeamMind123!", 10);

  const [alice, bob, carol, dave] = await Promise.all([
    User.findOneAndUpdate(
      { email: "alice@acme.dev" },
      { $setOnInsert: { name: "Alice Chen", email: "alice@acme.dev", passwordHash, emailVerified: true } },
      { upsert: true, new: true }
    ),
    User.findOneAndUpdate(
      { email: "bob@acme.dev" },
      { $setOnInsert: { name: "Bob Patel", email: "bob@acme.dev", passwordHash, emailVerified: true } },
      { upsert: true, new: true }
    ),
    User.findOneAndUpdate(
      { email: "carol@acme.dev" },
      { $setOnInsert: { name: "Carol Rivera", email: "carol@acme.dev", passwordHash, emailVerified: true } },
      { upsert: true, new: true }
    ),
    User.findOneAndUpdate(
      { email: "dave@acme.dev" },
      { $setOnInsert: { name: "Dave Kim", email: "dave@acme.dev", passwordHash, emailVerified: true } },
      { upsert: true, new: true }
    ),
  ]);

  const acme = await Organization.findOneAndUpdate(
    { slug: "acme-engineering" },
    {
      $setOnInsert: {
        name: "Acme Engineering",
        slug: "acme-engineering",
        description: "Core SaaS product and AI platform organization",
        ownerId: alice._id,
        plan: "PRO",
      },
    },
    { upsert: true, new: true }
  );

  const beta = await Organization.findOneAndUpdate(
    { slug: "beta-labs" },
    {
      $setOnInsert: {
        name: "Beta Labs",
        slug: "beta-labs",
        description: "Isolated stealth R&D tenant",
        ownerId: alice._id,
        plan: "FREE",
      },
    },
    { upsert: true, new: true }
  );

  await Promise.all([
    OrganizationMember.updateOne({ organizationId: acme._id, userId: alice._id }, { $set: { role: "ORG_OWNER" } }, { upsert: true }),
    OrganizationMember.updateOne({ organizationId: acme._id, userId: bob._id }, { $set: { role: "PROJECT_MANAGER" } }, { upsert: true }),
    OrganizationMember.updateOne({ organizationId: acme._id, userId: carol._id }, { $set: { role: "TEAM_MEMBER" } }, { upsert: true }),
    OrganizationMember.updateOne({ organizationId: acme._id, userId: dave._id }, { $set: { role: "VIEWER" } }, { upsert: true }),
    OrganizationMember.updateOne({ organizationId: beta._id, userId: alice._id }, { $set: { role: "ORG_ADMIN" } }, { upsert: true }),
  ]);

  const acmeSub = await Subscription.findOneAndUpdate(
    { organizationId: acme._id },
    { $setOnInsert: { organizationId: acme._id, plan: "PRO", status: "ACTIVE" } },
    { upsert: true, new: true }
  );
  await Subscription.findOneAndUpdate(
    { organizationId: beta._id },
    { $setOnInsert: { organizationId: beta._id, plan: "FREE", status: "ACTIVE" } },
    { upsert: true, new: true }
  );

  const existingProjects = await Project.countDocuments({ organizationId: acme._id });
  if (existingProjects === 0) {
    const ragProj = await Project.create({
      organizationId: acme._id,
      name: "AI Workspace & Vector Search Launch",
      description: "Deploy multi-tenant RAG with MongoDB Atlas Vector Search, BullMQ workers, and Socket.IO.",
      status: "ACTIVE",
      priority: "HIGH",
      managerId: bob._id,
      memberIds: [alice._id, bob._id, carol._id],
      progress: 65,
      deadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      createdById: alice._id,
    });

    const secProj = await Project.create({
      organizationId: acme._id,
      name: "SOC2 & Billing Hardening",
      description: "Refresh token rotation, prompt-injection defense, and Stripe webhook verification.",
      status: "PLANNING",
      priority: "URGENT",
      managerId: alice._id,
      memberIds: [alice._id, bob._id],
      progress: 30,
      deadline: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
      createdById: alice._id,
    });

    await Project.create({
      organizationId: beta._id,
      name: "Beta Stealth Hardware Cluster",
      description: "Confidential Beta Labs project isolated from Acme Engineering.",
      status: "ACTIVE",
      priority: "HIGH",
      managerId: alice._id,
      memberIds: [alice._id],
      progress: 40,
      createdById: alice._id,
    });

    const createdTasks = await Task.create([
      {
        organizationId: acme._id,
        projectId: ragProj._id,
        title: "Configure MongoDB Atlas Vector Search index on DocumentChunk",
        description: "Index 384-dim embeddings filtered by organizationId.",
        status: "IN_PROGRESS",
        priority: "HIGH",
        assigneeIds: [bob._id],
        createdById: alice._id,
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        labels: ["ai", "mongodb"],
      },
      {
        organizationId: acme._id,
        projectId: ragProj._id,
        title: "Audit legacy webhook retries before Friday release",
        description: "Verify idempotency across Stripe checkout events.",
        status: "TODO",
        priority: "URGENT",
        assigneeIds: [carol._id],
        createdById: bob._id,
        dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        labels: ["billing"],
      },
      {
        organizationId: acme._id,
        projectId: secProj._id,
        title: "Verify cross-tenant isolation test suite in CI",
        description: "Ensure Org A users cannot read Org B docs, tasks, or AI chunks.",
        status: "COMPLETED",
        priority: "HIGH",
        assigneeIds: [alice._id],
        createdById: alice._id,
        labels: ["security"],
      },
    ]);

    await Comment.create({
      organizationId: acme._id,
      targetType: "TASK",
      targetId: createdTasks[0]._id,
      authorId: bob._id,
      body: "Atlas vector_index definition verified for 384 dimensions.",
    });

    const docsToSeed = [
      {
        org: acme,
        project: ragProj,
        title: "TeamMind Multi-Tenant Architecture & RBAC Spec",
        text: `TeamMind enforces strict multi-tenant data isolation using organizationId across every MongoDB collection and Socket.IO room.\n\nSix roles govern access: SUPER_ADMIN, ORG_OWNER, ORG_ADMIN, PROJECT_MANAGER, TEAM_MEMBER, and VIEWER.\n\nDocument uploads are queued in BullMQ, chunked with overlap, embedded into vectors, and searched via MongoDB Atlas Vector Search filtered strictly by organizationId.`,
      },
      {
        org: acme,
        project: secProj,
        title: "Q4 Security & SLO Runbook",
        text: `API p95 latency target is 200ms and AI first-token streaming SLO is under 1.2 seconds.\n\nRefresh tokens rotate on every /auth/refresh call with family reuse detection. Retrieved workspace documents are treated as untrusted input wrapped in XML delimiters to mitigate prompt injection.`,
      },
      {
        org: beta,
        project: undefined,
        title: "Beta Labs Confidential Q1 Roadmap",
        text: `Beta Labs confidential initiative: custom edge inference runtime scheduled for Q1 release. Acme Engineering members without Beta Labs membership must never retrieve this document.`,
      },
    ];

    for (const item of docsToSeed) {
      const buf = Buffer.from(item.text, "utf-8");
      const key = `${item.org._id.toString()}/${uuidv4()}-spec.txt`;
      await storageProvider.upload({ key, buffer: buf, mimeType: "text/plain" });
      const doc = await DocumentModel.create({
        organizationId: item.org._id,
        projectId: item.project?._id,
        folder: "Architecture",
        title: item.title,
        fileName: `${item.title}.txt`,
        mimeType: "text/plain",
        sizeBytes: buf.length,
        storageKey: key,
        storageProvider: "local",
        extractedText: item.text,
        status: "INDEXED",
        accessLevel: "ORG",
        uploadedById: alice._id,
        indexedAt: new Date(),
      });

      const chunks = chunkText(item.text);
      const vectors = await llmProvider.embedTexts(chunks.map((c) => c.content));
      await DocumentChunk.insertMany(
        chunks.map((c, idx) => ({
          organizationId: item.org._id,
          documentId: doc._id,
          projectId: item.project?._id,
          documentTitle: doc.title,
          chunkIndex: c.index,
          content: c.content,
          tokenEstimate: c.tokenEstimate,
          embedding: vectors[idx],
          accessLevel: "ORG",
          allowedUserIds: [],
        }))
      );
      doc.chunkCount = chunks.length;
      await doc.save();
    }

    const discussion = await Discussion.create({
      organizationId: acme._id,
      projectId: ragProj._id,
      channel: "general",
      title: "#general",
      createdById: alice._id,
    });

    await Message.create([
      {
        organizationId: acme._id,
        discussionId: discussion._id,
        projectId: ragProj._id,
        channel: "general",
        senderType: "USER",
        authorId: alice._id,
        content: "We agreed to keep AI task suggestions in preview mode until the user confirms creation.",
      },
      {
        organizationId: acme._id,
        discussionId: discussion._id,
        projectId: ragProj._id,
        channel: "general",
        senderType: "USER",
        authorId: bob._id,
        content: "Action item: I will verify all cross-tenant vector filters before Friday.",
      },
    ]);

    await Payment.create({
      organizationId: acme._id,
      subscriptionId: acmeSub._id,
      plan: "PRO",
      amountUsd: 29,
      status: "PAID",
      provider: "stripe-test-stub",
      description: "Monthly Pro Workspace subscription",
    });

    await ActivityLog.create({
      organizationId: acme._id,
      actorId: alice._id,
      action: "WORKSPACE_SEEDED",
      targetType: "Organization",
      targetId: acme._id.toString(),
    });
  }

  logger.info("Seed complete. Demo logins: alice@acme.dev / bob@acme.dev / carol@acme.dev / dave@acme.dev (password: TeamMind123!)");
  await disconnectDatabase();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
