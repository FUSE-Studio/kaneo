import { and, asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type {
  ImportedProject,
  ImportSource,
} from "../../packages/importers/dist/index.js";
import db, { schema } from "../../apps/api/src/database";
import { waitForActiveImports } from "../../apps/api/src/import/active-imports";
import { createApp } from "../../apps/api/src/index";
import { mockAuthenticatedSession } from "./helpers/auth";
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

function sourceProject(): ImportedProject {
  const task = (key: string, columnKey: string, number: number) => ({
    key,
    number,
    columnKey,
    title: `Imported ${key}`,
    description: "",
    priority: "no-priority" as const,
    labelKeys: [],
    comments: [],
  });
  return {
    name: "Sprint Board",
    key: "spr",
    description: "From the source",
    columns: [
      { key: "c1", name: "To Do", isFinal: false },
      { key: "c2", name: "QA", isFinal: false },
    ],
    labels: [],
    tasks: [
      { ...task("a", "c1", 7), creator: { name: "Anne Stevens" } },
      task("b", "c2", 8),
      task("c", "c1", 9),
    ],
    relations: [],
    warnings: [],
  };
}

function fakeSource(): ImportSource {
  return {
    listProjects: vi.fn(async () => [
      { id: "p1", name: "Sprint Board" },
      { id: "p2", name: "Website Issues" },
    ]),
    readProject: vi.fn(async () => sourceProject()),
  };
}

function startImport(body: Record<string, unknown>) {
  return createApp().app.request("/api/import/runs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ connection, projectIds: ["p1"], ...body }),
  });
}

async function finishedRun(workspaceId: string, runId: string) {
  await waitForActiveImports();
  const polled = await createApp().app.request(
    `/api/import/runs/${workspaceId}/${runId}`,
  );
  const { run } = (await polled.json()) as {
    run: {
      projects: {
        status: string;
        projectId: string | null;
        projectSlug: string | null;
        counts: { columns: number; tasks: number };
      }[];
    };
  };
  return run.projects;
}

describe("API integration: import into an existing project", () => {
  beforeEach(async () => {
    await resetTestDatabase();
    importers.connectSource.mockReset();
    importers.connectSource.mockResolvedValue(fakeSource());
  });

  it("adds tasks after the project's own, keeping its board and numbers", async () => {
    const admin = await createWorkspaceMember({
      role: "admin",
      userName: "Importer",
    });
    const workspaceId = admin.workspace.id;
    const { project, columns } = await createProjectFixture({
      workspaceId,
      name: "Website",
      slug: "WEB",
    });
    await db
      .update(schema.projectTable)
      .set({ lastTaskNumber: 1 })
      .where(eq(schema.projectTable.id, project.id));
    await db.insert(schema.taskTable).values({
      projectId: project.id,
      title: "Already here",
      status: "to-do",
      columnId: columns.todo.id,
      number: 1,
      position: 5,
      priority: "no-priority",
    });
    mockAuthenticatedSession(admin.user);

    const started = await startImport({
      workspaceId,
      targets: { p1: project.id },
    });
    expect(started.status).toBe(202);
    const { run } = (await started.json()) as { run: { id: string } };
    const [imported] = await finishedRun(workspaceId, run.id);
    expect(imported).toMatchObject({
      status: "completed",
      projectId: project.id,
      projectSlug: "WEB",
      counts: { columns: 1, tasks: 3 },
    });

    const [after] = await db
      .select()
      .from(schema.projectTable)
      .where(eq(schema.projectTable.id, project.id));
    expect(after).toMatchObject({
      name: "Website",
      slug: "WEB",
      description: null,
      lastTaskNumber: 4,
    });

    const board = await db
      .select({
        slug: schema.columnTable.slug,
        position: schema.columnTable.position,
      })
      .from(schema.columnTable)
      .where(eq(schema.columnTable.projectId, project.id))
      .orderBy(asc(schema.columnTable.position));
    expect(board).toEqual([
      { slug: "to-do", position: 0 },
      { slug: "in-progress", position: 1 },
      { slug: "in-review", position: 2 },
      { slug: "done", position: 3 },
      { slug: "qa", position: 4 },
    ]);

    const tasks = await db
      .select({
        id: schema.taskTable.id,
        title: schema.taskTable.title,
        number: schema.taskTable.number,
        status: schema.taskTable.status,
        position: schema.taskTable.position,
      })
      .from(schema.taskTable)
      .where(eq(schema.taskTable.projectId, project.id))
      .orderBy(asc(schema.taskTable.number));
    expect(tasks.map(({ id: _id, ...task }) => task)).toEqual([
      { title: "Already here", number: 1, status: "to-do", position: 5 },
      { title: "Imported a", number: 2, status: "to-do", position: 6 },
      { title: "Imported b", number: 3, status: "qa", position: 1 },
      { title: "Imported c", number: 4, status: "to-do", position: 7 },
    ]);

    const created = await db
      .select({
        userId: schema.activityTable.userId,
        externalUserName: schema.activityTable.externalUserName,
        externalSource: schema.activityTable.externalSource,
        eventData: schema.activityTable.eventData,
      })
      .from(schema.activityTable)
      .where(
        and(
          eq(schema.activityTable.type, "created"),
          eq(schema.activityTable.taskId, tasks[1]?.id ?? ""),
        ),
      );
    expect(created).toEqual([
      {
        userId: admin.user.id,
        externalUserName: "Anne Stevens",
        externalSource: "planka",
        eventData: { importedBy: admin.user.id },
      },
    ]);
  });

  it("gives a project with no tasks the source's board, keeping columns with rules", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    const workspaceId = admin.workspace.id;
    const { project, columns } = await createProjectFixture({
      workspaceId,
      name: "Website",
      slug: "WEB",
    });
    await db.insert(schema.workflowRuleTable).values({
      projectId: project.id,
      integrationType: "github",
      eventType: "pr_merged",
      columnId: columns.done.id,
    });
    mockAuthenticatedSession(admin.user);

    const started = await startImport({
      workspaceId,
      targets: { p1: project.id },
    });
    expect(started.status).toBe(202);
    const { run } = (await started.json()) as { run: { id: string } };
    const [imported] = await finishedRun(workspaceId, run.id);
    expect(imported?.status).toBe("completed");

    const board = await db
      .select({
        id: schema.columnTable.id,
        slug: schema.columnTable.slug,
        position: schema.columnTable.position,
      })
      .from(schema.columnTable)
      .where(eq(schema.columnTable.projectId, project.id))
      .orderBy(asc(schema.columnTable.position));
    expect(board.map(({ slug, position }) => ({ slug, position }))).toEqual([
      { slug: "to-do", position: 0 },
      { slug: "qa", position: 1 },
      { slug: "done", position: 2 },
    ]);
    expect(board[0]?.id).toBe(columns.todo.id);
    expect(await db.select().from(schema.workflowRuleTable)).toHaveLength(1);
  });

  it("refuses a project from another workspace or an archived one", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    const other = await createWorkspaceMember({ role: "admin" });
    const foreign = await createProjectFixture({
      workspaceId: other.workspace.id,
    });
    const archived = await createProjectFixture({
      workspaceId: admin.workspace.id,
    });
    await db
      .update(schema.projectTable)
      .set({ archivedAt: new Date() })
      .where(eq(schema.projectTable.id, archived.project.id));
    mockAuthenticatedSession(admin.user);

    const notHere = await startImport({
      workspaceId: admin.workspace.id,
      targets: { p1: foreign.project.id },
    });
    expect(notHere.status).toBe(404);

    const unarchive = await startImport({
      workspaceId: admin.workspace.id,
      targets: { p1: archived.project.id },
    });
    expect(unarchive.status).toBe(400);
    expect((await readErrorBody(unarchive)).message).toBe(
      "Unarchive the project before importing into it.",
    );
    expect(importers.connectSource).not.toHaveBeenCalled();
  });

  it("imports each selected project into its own choice of project", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    const workspaceId = admin.workspace.id;
    const { project } = await createProjectFixture({
      workspaceId,
      name: "Website",
      slug: "WEB",
    });
    mockAuthenticatedSession(admin.user);

    const started = await startImport({
      workspaceId,
      projectIds: ["p1", "p2"],
      targets: { p2: project.id },
    });
    expect(started.status).toBe(202);
    const { run } = (await started.json()) as { run: { id: string } };
    const [first, second] = await finishedRun(workspaceId, run.id);

    expect(first?.status).toBe("completed");
    expect(first?.projectId).not.toBe(project.id);
    expect(second).toMatchObject({
      status: "completed",
      projectId: project.id,
    });

    const extra = await startImport({
      workspaceId,
      targets: { p2: project.id },
    });
    expect(extra.status).toBe(400);
  });

  it("ignores choices for a built-in source", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    mockAuthenticatedSession(admin.user);

    const started = await startImport({
      workspaceId: admin.workspace.id,
      choices: { completed: "skip" },
    });
    expect(started.status).toBe(202);
    await waitForActiveImports();
  });
});
