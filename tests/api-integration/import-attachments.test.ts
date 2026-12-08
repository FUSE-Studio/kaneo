import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type {
  ImportedProject,
  ImportSource,
} from "../../packages/importers/dist/index.js";

const importers = vi.hoisted(() => ({ connectSource: vi.fn() }));
const storage = vi.hoisted(() => ({
  configured: true,
  putStorageObject: vi.fn(),
  deleteS3Object: vi.fn(),
}));
const relations = vi.hoisted(() => ({ fail: false }));
const leases = vi.hoisted(() => ({ failRenewal: false }));

vi.mock("../../packages/importers/dist/index.js", async (original) => ({
  ...(await original<
    typeof import("../../packages/importers/dist/index.js")
  >()),
  connectSource: importers.connectSource,
}));
vi.mock("../../apps/api/src/storage/s3", async (original) => ({
  ...(await original<typeof import("../../apps/api/src/storage/s3")>()),
  isStorageConfigured: () => storage.configured,
  getMaxImageUploadBytes: () => 10,
  buildTaskAssetKey: (context: {
    projectId: string;
    taskId: string;
    filename: string;
  }) => `imports/${context.projectId}/${context.taskId}/${context.filename}`,
  putStorageObject: storage.putStorageObject,
  deleteS3Object: storage.deleteS3Object,
}));
vi.mock("../../apps/api/src/storage/cleanup-queue", async (original) => {
  const actual =
    await original<typeof import("../../apps/api/src/storage/cleanup-queue")>();
  return {
    ...actual,
    renewStorageLeases: vi.fn(
      async (...args: Parameters<typeof actual.renewStorageLeases>) => {
        if (leases.failRenewal) throw new Error("database offline");
        return actual.renewStorageLeases(...args);
      },
    ),
  };
});
vi.mock(
  "../../apps/api/src/import/writer/write-import-relations",
  async (original) => {
    const actual =
      await original<
        typeof import("../../apps/api/src/import/writer/write-import-relations")
      >();
    return {
      ...actual,
      writeImportRelations: vi.fn(
        async (...args: Parameters<typeof actual.writeImportRelations>) => {
          if (relations.fail) throw new Error("save failed");
          return actual.writeImportRelations(...args);
        },
      ),
    };
  },
);

import { eq } from "drizzle-orm";
import db, { schema } from "../../apps/api/src/database";
import { waitForActiveImports } from "../../apps/api/src/import/active-imports";
import { createApp } from "../../apps/api/src/index";
import { normalizeApiServerUrl } from "../../apps/api/src/utils/openapi-spec";
import { mockAuthenticatedSession } from "./helpers/auth";
import { resetTestDatabase } from "./helpers/database";
import {
  createProjectFixture,
  createWorkspaceMember,
} from "./helpers/fixtures";

const bytes = (count: number) => async () =>
  new Response(new Uint8Array(count).fill(1), {
    headers: { "content-type": "image/png" },
  });

function sourceProject(): ImportedProject {
  return {
    name: "Sprint Board",
    columns: [{ key: "c1", name: "To Do", isFinal: false }],
    labels: [],
    tasks: [
      {
        key: "t1",
        columnKey: "c1",
        title: "With files",
        description: "Look: ![](https://asana.test/inline-1)",
        priority: "no-priority",
        labelKeys: [],
        comments: [],
        attachments: [
          {
            name: "chart.png",
            url: "https://asana.test/chart",
            replaces: "https://asana.test/inline-1",
            download: bytes(4),
          },
          { name: "Brief", url: "https://drive.test/brief" },
          {
            name: "huge.png",
            url: "https://asana.test/huge",
            download: bytes(50),
          },
        ],
      },
    ],
    relations: [],
    warnings: [],
  };
}

function fakeSource(): ImportSource {
  return {
    listProjects: vi.fn(async () => [{ id: "p1", name: "Sprint Board" }]),
    readProject: vi.fn(async () => sourceProject()),
  };
}

async function runImport(
  workspaceId: string,
  extra: Record<string, unknown> = {},
) {
  const started = await createApp().app.request("/api/import/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...extra,
      workspaceId,
      projectIds: ["p1"],
      connection: {
        source: "planka",
        url: "https://planka.example.com",
        apiKey: "planka-secret-key-0123456789",
      },
    }),
  });
  expect(started.status).toBe(202);
  const { run } = (await started.json()) as { run: { id: string } };
  await waitForActiveImports();
  const polled = await createApp().app.request(
    `/api/import/runs/${workspaceId}/${run.id}`,
  );
  const body = (await polled.json()) as {
    run: {
      projects: {
        status: string;
        projectId: string | null;
        warnings: string[];
        counts: { attachments?: number };
      }[];
    };
  };
  return body.run.projects[0];
}

async function leftovers() {
  return {
    leases: await db.select().from(schema.jobLeaseTable),
    queued: await db.select().from(schema.storageCleanupTable),
  };
}

describe("API integration: import attachments", () => {
  beforeEach(async () => {
    await resetTestDatabase();
    importers.connectSource.mockReset();
    importers.connectSource.mockResolvedValue(fakeSource());
    storage.configured = true;
    storage.putStorageObject.mockReset();
    storage.deleteS3Object.mockReset();
    relations.fail = false;
    leases.failRenewal = false;
  });

  it("copies files into storage and links the rest", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    mockAuthenticatedSession(admin.user);

    const imported = await runImport(admin.workspace.id);
    expect(imported?.status).toBe("completed");
    expect(imported?.counts.attachments).toBe(1);
    expect(imported?.warnings).toEqual([
      "1 attachment is larger than this server's 10 bytes limit, so it links to the original instead.",
    ]);

    const [asset] = await db.select().from(schema.assetTable);
    expect(asset).toMatchObject({
      filename: "chart.png",
      mimeType: "image/png",
      size: 4,
      kind: "image",
      projectId: imported?.projectId,
    });
    expect(storage.putStorageObject).toHaveBeenCalledWith(
      asset?.objectKey,
      expect.any(Uint8Array),
      "image/png",
    );

    const [task] = await db
      .select()
      .from(schema.taskTable)
      .where(eq(schema.taskTable.id, asset?.taskId ?? ""));
    expect(task?.description).toBe(
      [
        // Absolute, like uploads: attachment cards only open absolute URLs.
        `Look: ![](${normalizeApiServerUrl(process.env.KANEO_API_URL || "http://localhost")}/asset/${asset?.id})`,
        "",
        "**Attachments**",
        "",
        "- [Brief](<https://drive.test/brief>)",
        "",
        "- [huge.png](<https://asana.test/huge>)",
      ].join("\n"),
    );
    expect(await leftovers()).toEqual({ leases: [], queued: [] });
  });

  it("deletes copied files when the project can't be saved", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    mockAuthenticatedSession(admin.user);
    relations.fail = true;

    const imported = await runImport(admin.workspace.id);
    expect(imported?.status).toBe("failed");

    const uploaded = storage.putStorageObject.mock.calls[0]?.[0];
    expect(storage.deleteS3Object).toHaveBeenCalledWith(uploaded);
    expect(await db.select().from(schema.assetTable)).toEqual([]);
    expect(await leftovers()).toEqual({ leases: [], queued: [] });
  });

  it("leaves a file the storage won't delete to the cleanup job", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    mockAuthenticatedSession(admin.user);
    relations.fail = true;
    storage.deleteS3Object.mockRejectedValue(new Error("storage offline"));

    await runImport(admin.workspace.id);

    const { leases, queued } = await leftovers();
    expect(leases).toEqual([]);
    expect(queued.map((row) => row.objectKey)).toEqual([
      storage.putStorageObject.mock.calls[0]?.[0],
    ]);
  });

  it("links every file when the server has no storage", async () => {
    storage.configured = false;
    const admin = await createWorkspaceMember({ role: "admin" });
    mockAuthenticatedSession(admin.user);

    const imported = await runImport(admin.workspace.id);
    expect(imported?.counts.attachments).toBe(0);
    expect(imported?.warnings).toEqual([
      "2 attachments link to the original instead of being copied, because this Kaneo server has no file storage set up.",
    ]);
    expect(storage.putStorageObject).not.toHaveBeenCalled();
  });

  it("links a file the storage refused, leaving its key for the cleanup job", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    mockAuthenticatedSession(admin.user);
    storage.putStorageObject.mockRejectedValue(new Error("storage offline"));

    const imported = await runImport(admin.workspace.id);
    expect(imported?.status).toBe("completed");
    expect(imported?.counts.attachments).toBe(0);
    expect(imported?.warnings).toContain(
      "1 attachment could not be saved to this server's file storage, so it links to the original instead.",
    );
    expect(await db.select().from(schema.assetTable)).toEqual([]);

    const { leases: held, queued } = await leftovers();
    expect(held).toEqual([]);
    expect(queued.map((row) => row.objectKey)).toEqual([
      storage.putStorageObject.mock.calls[0]?.[0],
    ]);
  });

  it("stores files under the project they are imported into", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    const { project } = await createProjectFixture({
      workspaceId: admin.workspace.id,
    });
    mockAuthenticatedSession(admin.user);

    const imported = await runImport(admin.workspace.id, {
      targets: { p1: project.id },
    });
    expect(imported).toMatchObject({
      status: "completed",
      projectId: project.id,
      counts: { attachments: 1 },
    });

    const [asset] = await db.select().from(schema.assetTable);
    expect(asset?.projectId).toBe(project.id);
    expect(asset?.objectKey.startsWith(`imports/${project.id}/`)).toBe(true);
    expect(await leftovers()).toEqual({ leases: [], queued: [] });
  });

  it("deletes copied files when copying fails partway", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    mockAuthenticatedSession(admin.user);
    leases.failRenewal = true;

    const imported = await runImport(admin.workspace.id);
    expect(imported?.status).toBe("failed");

    const uploaded = storage.putStorageObject.mock.calls[0]?.[0];
    expect(uploaded).toBeDefined();
    expect(storage.deleteS3Object).toHaveBeenCalledWith(uploaded);
    expect(await db.select().from(schema.assetTable)).toEqual([]);
    expect(await db.select().from(schema.projectTable)).toEqual([]);
    expect(await leftovers()).toEqual({ leases: [], queued: [] });
  });
});
