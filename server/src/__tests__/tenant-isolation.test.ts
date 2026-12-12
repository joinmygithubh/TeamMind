import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { setupTestDatabase } from "./testSetup.js";

setupTestDatabase();
const app = createApp();

describe("Multi-Tenant Data Isolation", () => {
  it("prevents Organization A user from accessing Organization B projects, tasks, documents, search, and AI RAG", async () => {
    const orgAReg = await request(app).post("/api/v1/auth/register").send({
      name: "Tenant A Owner",
      email: "a@tenant-a.dev",
      password: "Password123!",
      organizationName: "Org Alpha",
    });
    const tokenA = orgAReg.body.data.accessToken as string;
    const orgAId = orgAReg.body.data.organization.id as string;

    const orgBReg = await request(app).post("/api/v1/auth/register").send({
      name: "Tenant B Owner",
      email: "b@tenant-b.dev",
      password: "Password123!",
      organizationName: "Org Beta",
    });
    const tokenB = orgBReg.body.data.accessToken as string;
    const orgBId = orgBReg.body.data.organization.id as string;

    // Org B creates a confidential project & indexed document
    const projB = await request(app)
      .post("/api/v1/projects")
      .set("Authorization", `Bearer ${tokenB}`)
      .set("x-organization-id", orgBId)
      .send({ name: "Beta Top Secret Project" });
    expect(projB.status).toBe(201);

    const docB = await request(app)
      .post("/api/v1/documents/text")
      .set("Authorization", `Bearer ${tokenB}`)
      .set("x-organization-id", orgBId)
      .send({
        title: "Beta Confidential Secret",
        content: "Project Helios launch code is DELTA-9988 inside Beta Labs.",
      });
    expect(docB.status).toBe(201);

    // Wait briefly for inline document chunking & indexing
    await new Promise((r) => setTimeout(r, 150));

    // User A tries to read Org B projects with Org B header -> 403 Forbidden
    const crossProj = await request(app)
      .get("/api/v1/projects")
      .set("Authorization", `Bearer ${tokenA}`)
      .set("x-organization-id", orgBId);
    expect(crossProj.status).toBe(403);

    // User A tries to read Org B documents -> 403 Forbidden
    const crossDocs = await request(app)
      .get("/api/v1/documents")
      .set("Authorization", `Bearer ${tokenA}`)
      .set("x-organization-id", orgBId);
    expect(crossDocs.status).toBe(403);

    // User A searches inside Org A for Org B's secret -> returns 0 matches
    const searchA = await request(app)
      .get("/api/v1/search?q=Helios")
      .set("Authorization", `Bearer ${tokenA}`)
      .set("x-organization-id", orgAId);
    expect(searchA.status).toBe(200);
    expect(searchA.body.data.documents).toHaveLength(0);
    expect(searchA.body.data.projects).toHaveLength(0);

    // User A asks AI RAG Assistant inside Org A about Org B's secret -> never retrieves Org B's chunk
    const ragA = await request(app)
      .post("/api/v1/ai/chat/stream")
      .set("Authorization", `Bearer ${tokenA}`)
      .set("x-organization-id", orgAId)
      .send({ query: "What is Project Helios launch code?" });
    expect(ragA.status).toBe(200);
    expect(ragA.text).not.toContain("DELTA-9988");
    expect(ragA.text).not.toContain("Beta Confidential Secret");
  });
});
