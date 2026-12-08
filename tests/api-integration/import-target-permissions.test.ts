import { createHash, randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import db, { schema } from "../../apps/api/src/database";
import { createApp } from "../../apps/api/src/index";
import { claimPeopleListing } from "../../apps/api/src/import/people/people-listing-lock";
import { mockAnonymousSession, mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import { readErrorBody } from "./helpers/error-body";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const importers = vi.hoisted(() => ({ connectSource: vi.fn() }));
vi.mock("../../packages/importers/dist/index.js", async (original) => ({
  ...(await original<
    typeof import("../../packages/importers/dist/index.js")
  >()),
  connectSource: importers.connectSource,
}));

const connection = {
  source: "planka",
  url: "https://planka.example.com",
  apiKey: "planka-secret-key-0123456789",
};

const IMPORT_ONLY = {
  workspace: ["read", "manage_settings"],
  project: ["create", "read"],
  task: ["read"],
};

const TARGET_DENIED =
  "Importing into an existing project needs the project:update, task:create and label:create permissions.";

function post(
  path: string,
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
) {
  return createApp().app.request(`/api/import${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ connection, projectIds: ["p1"], ...body }),
  });
}

describe("API integration: importing into an existing project needs write permissions", () => {
  beforeEach(async () => {
    await resetTestDatabase();
    importers.connectSource.mockReset();
  });

  it("refuses a role that can import but not edit the target project", async () => {
    const member = await createWorkspaceMember({ role: "importer" });
    await db.insert(schema.workspaceRoleTable).values({
      workspaceId: member.workspace.id,
      role: "importer",
      permission: JSON.stringify(IMPORT_ONLY),
    });
    const { project } = await createProjectFixture({
      workspaceId: member.workspace.id,
    });
    mockAuthenticatedSession(member.user);

    for (const path of ["/runs", "/people"]) {
      const response = await post(path, {
        workspaceId: member.workspace.id,
        targets: { p1: project.id },
      });
      expect(response.status, path).toBe(403);
      expect((await readErrorBody(response)).message).toBe(TARGET_DENIED);
    }
    expect(importers.connectSource).not.toHaveBeenCalled();
  });

  it("refuses an API key scoped to importing only, even for an admin", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    const { project } = await createProjectFixture({
      workspaceId: admin.workspace.id,
    });
    mockAnonymousSession();
    const key = `kaneo_test_${randomUUID()}`;
    await db.insert(schema.apikeyTable).values({
      referenceId: admin.user.id,
      userId: admin.user.id,
      key: createHash("sha256").update(key).digest("base64url"),
      name: "import-only key",
      createdAt: new Date(),
      updatedAt: new Date(),
      permissions: JSON.stringify(IMPORT_ONLY),
      enabled: true,
    });

    const response = await post(
      "/runs",
      { workspaceId: admin.workspace.id, targets: { p1: project.id } },
      { Authorization: `Bearer ${key}` },
    );
    expect(response.status).toBe(403);
    expect(importers.connectSource).not.toHaveBeenCalled();
  });
});

describe("API integration: one people listing per workspace", () => {
  beforeEach(async () => {
    await resetTestDatabase();
    importers.connectSource.mockReset();
  });

  it("answers 409 while another listing runs, without signing in to the source", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    mockAuthenticatedSession(admin.user);
    const release = claimPeopleListing(admin.workspace.id);
    try {
      const response = await post("/people", {
        workspaceId: admin.workspace.id,
      });
      expect(response.status).toBe(409);
      expect(importers.connectSource).not.toHaveBeenCalled();
    } finally {
      release?.();
    }
  });
});
