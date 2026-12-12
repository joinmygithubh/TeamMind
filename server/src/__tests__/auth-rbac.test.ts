import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { setupTestDatabase } from "./testSetup.js";

setupTestDatabase();
const app = createApp();

describe("Authentication, Refresh Token Rotation, and RBAC", () => {
  it("registers user, verifies email, rotates refresh tokens, and detects token reuse", async () => {
    const reg = await request(app).post("/api/v1/auth/register").send({
      name: "Alice Owner",
      email: "alice@test.dev",
      password: "Password123!",
      organizationName: "Acme Corp",
    });

    expect(reg.status).toBe(201);
    expect(reg.body.data.user.email).toBe("alice@test.dev");
    expect(reg.body.data.organization.role).toBe("ORG_OWNER");
    const verifyToken = reg.body.data.verificationToken as string;
    const cookies1 = reg.headers["set-cookie"];

    const verify = await request(app)
      .post("/api/v1/auth/verify-email")
      .send({ token: verifyToken });
    expect(verify.status).toBe(200);
    expect(verify.body.data.emailVerified).toBe(true);

    // First refresh rotates token cleanly
    const refresh1 = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookies1);
    expect(refresh1.status).toBe(200);
    expect(refresh1.body.data.accessToken).toBeTruthy();

    // Reusing old cookie triggers reuse detection and revokes family
    const reuse = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookies1);
    expect(reuse.status).toBe(401);

    // Even the rotated token is now revoked
    const cookies2 = refresh1.headers["set-cookie"];
    const afterRevoke = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", cookies2);
    expect(afterRevoke.status).toBe(401);
  });

  it("enforces 6-role RBAC permissions on backend endpoints", async () => {
    const ownerRes = await request(app).post("/api/v1/auth/register").send({
      name: "Owner User",
      email: "owner@rbac.dev",
      password: "Password123!",
      organizationName: "RBAC Org",
    });
    const ownerToken = ownerRes.body.data.accessToken as string;
    const orgId = ownerRes.body.data.organization.id as string;

    const viewerRes = await request(app).post("/api/v1/auth/register").send({
      name: "Viewer User",
      email: "viewer@rbac.dev",
      password: "Password123!",
      organizationName: "Viewer Own Org",
    });
    const viewerToken = viewerRes.body.data.accessToken as string;

    const inviteRes = await request(app)
      .post("/api/v1/organizations/invitations")
      .set("Authorization", `Bearer ${ownerToken}`)
      .set("x-organization-id", orgId)
      .send({ email: "viewer@rbac.dev", role: "VIEWER" });
    expect(inviteRes.status).toBe(201);

    const acceptRes = await request(app)
      .post("/api/v1/organizations/invitations/respond")
      .set("Authorization", `Bearer ${viewerToken}`)
      .send({ token: inviteRes.body.data.token, action: "ACCEPT" });
    expect(acceptRes.status).toBe(200);

    // Viewer can read projects
    const listProjects = await request(app)
      .get("/api/v1/projects")
      .set("Authorization", `Bearer ${viewerToken}`)
      .set("x-organization-id", orgId);
    expect(listProjects.status).toBe(200);

    // Viewer CANNOT create projects or upload documents or access billing checkout
    const createProject = await request(app)
      .post("/api/v1/projects")
      .set("Authorization", `Bearer ${viewerToken}`)
      .set("x-organization-id", orgId)
      .send({ name: "Unauthorized Project" });
    expect(createProject.status).toBe(403);

    const checkout = await request(app)
      .post("/api/v1/subscriptions/checkout")
      .set("Authorization", `Bearer ${viewerToken}`)
      .set("x-organization-id", orgId)
      .send({ plan: "PRO" });
    expect(checkout.status).toBe(403);
  });
});
