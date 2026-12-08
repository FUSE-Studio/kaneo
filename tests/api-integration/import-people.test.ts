import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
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
import { createWorkspaceMember } from "./helpers/fixtures";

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

const ANNE = { key: "p-anne", name: "Anne Stevens", email: "anne@old.test" };
const BEN = { key: "p-ben", name: "Ben Ortiz", email: "ben@fuse.test" };

function sourceProject(): ImportedProject {
  return {
    name: "Sprint Board",
    columns: [{ key: "c1", name: "To Do", isFinal: false }],
    labels: [],
    tasks: [
      {
        key: "t1",
        columnKey: "c1",
        title: "Linked by hand",
        description: "",
        priority: "no-priority",
        labelKeys: [],
        creator: ANNE,
        assignee: ANNE,
        comments: [{ author: ANNE, body: "From Anne" }],
      },
      {
        key: "t2",
        columnKey: "c1",
        title: "Matched by email",
        description: "",
        priority: "no-priority",
        labelKeys: [],
        creator: BEN,
        comments: [{ author: BEN, body: "From Ben" }],
      },
    ],
    relations: [],
    warnings: [],
  };
}

function fakeSource(withPeople = true): ImportSource {
  return {
    listProjects: vi.fn(async () => [{ id: "p1", name: "Sprint Board" }]),
    readProject: vi.fn(async () => sourceProject()),
    ...(withPeople ? { listPeople: vi.fn(async () => [BEN, ANNE]) } : {}),
  };
}

function post(path: string, body: Record<string, unknown>) {
  return createApp().app.request(`/api/import${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ connection, projectIds: ["p1"], ...body }),
  });
}

async function addMember(workspaceId: string, name: string, email: string) {
  const id = `user-${randomUUID()}`;
  await db
    .insert(schema.userTable)
    .values({ id, email, emailVerified: true, name });
  await db.insert(schema.workspaceUserTable).values({
    workspaceId,
    userId: id,
    role: "member",
    joinedAt: new Date(),
  });
  return id;
}

async function importedActivity(workspaceId: string, body: object) {
  const started = await post("/runs", { workspaceId, ...body });
  expect(started.status).toBe(202);
  await waitForActiveImports();
  const rows = await db
    .select({
      title: schema.taskTable.title,
      assignee: schema.taskTable.userId,
      type: schema.activityTable.type,
      userId: schema.activityTable.userId,
      externalUserName: schema.activityTable.externalUserName,
    })
    .from(schema.activityTable)
    .innerJoin(
      schema.taskTable,
      eq(schema.activityTable.taskId, schema.taskTable.id),
    )
    .innerJoin(
      schema.projectTable,
      and(
        eq(schema.taskTable.projectId, schema.projectTable.id),
        eq(schema.projectTable.workspaceId, workspaceId),
      ),
    );
  return rows.sort((a, b) =>
    `${a.title}${a.type}`.localeCompare(`${b.title}${b.type}`),
  );
}

describe("API integration: match people before an import", () => {
  beforeEach(async () => {
    await resetTestDatabase();
    importers.connectSource.mockReset();
  });

  it("lists the source's people with a suggested member", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    const ben = await addMember(
      admin.workspace.id,
      "Ben Ortiz",
      "ben@fuse.test",
    );
    importers.connectSource.mockResolvedValue(fakeSource());
    mockAuthenticatedSession(admin.user);

    const response = await post("/people", { workspaceId: admin.workspace.id });
    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      people: unknown[];
      members: { id: string }[];
    };
    expect(body.people).toEqual([
      { ...ANNE, suggestedUserId: null },
      { ...BEN, suggestedUserId: ben },
    ]);
    expect(body.members.map((member) => member.id).sort()).toEqual(
      [admin.user.id, ben].sort(),
    );
  });

  it("returns no people for a source that cannot list them", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    importers.connectSource.mockResolvedValue(fakeSource(false));
    mockAuthenticatedSession(admin.user);

    const response = await post("/people", { workspaceId: admin.workspace.id });
    expect(((await response.json()) as { people: unknown[] }).people).toEqual(
      [],
    );
  });

  it("credits linked and matching members, and names everyone else", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    const workspaceId = admin.workspace.id;
    const anne = await addMember(workspaceId, "Anne S.", "anne@fuse.test");
    const ben = await addMember(workspaceId, "Ben Ortiz", "ben@fuse.test");
    importers.connectSource.mockResolvedValue(fakeSource());
    mockAuthenticatedSession(admin.user);

    expect(
      await importedActivity(workspaceId, {
        people: [{ key: ANNE.key, userId: anne }],
      }),
    ).toEqual([
      {
        title: "Linked by hand",
        assignee: anne,
        type: "comment",
        userId: anne,
        externalUserName: null,
      },
      {
        title: "Linked by hand",
        assignee: anne,
        type: "created",
        userId: anne,
        externalUserName: null,
      },
      {
        title: "Matched by email",
        assignee: null,
        type: "comment",
        userId: ben,
        externalUserName: null,
      },
      {
        title: "Matched by email",
        assignee: null,
        type: "created",
        userId: ben,
        externalUserName: null,
      },
    ]);
  });

  it("names creators and authors when linking is off, but still assigns", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    const workspaceId = admin.workspace.id;
    const anne = await addMember(workspaceId, "Anne S.", "anne@fuse.test");
    await addMember(workspaceId, "Ben Ortiz", "ben@fuse.test");
    importers.connectSource.mockResolvedValue(fakeSource());
    mockAuthenticatedSession(admin.user);

    const rows = await importedActivity(workspaceId, {
      linkPeople: false,
      people: [{ key: ANNE.key, userId: anne }],
    });
    expect(
      rows.map(({ title, type, userId, externalUserName, assignee }) => ({
        title,
        type,
        mine: userId === admin.user.id,
        externalUserName,
        assignee,
      })),
    ).toEqual([
      {
        title: "Linked by hand",
        type: "comment",
        mine: false,
        externalUserName: null,
        assignee: anne,
      },
      {
        title: "Linked by hand",
        type: "created",
        mine: false,
        externalUserName: null,
        assignee: anne,
      },
      {
        title: "Matched by email",
        type: "comment",
        mine: true,
        externalUserName: "Ben Ortiz",
        assignee: null,
      },
      {
        title: "Matched by email",
        type: "created",
        mine: true,
        externalUserName: "Ben Ortiz",
        assignee: null,
      },
    ]);
  });

  it("refuses a link to someone who is not a member", async () => {
    const admin = await createWorkspaceMember({ role: "admin" });
    const outsider = await createWorkspaceMember({ role: "admin" });
    importers.connectSource.mockResolvedValue(fakeSource());
    mockAuthenticatedSession(admin.user);

    const started = await post("/runs", {
      workspaceId: admin.workspace.id,
      people: [{ key: ANNE.key, userId: outsider.user.id }],
    });
    expect(started.status).toBe(400);
    expect((await readErrorBody(started)).message).toBe(
      "A matched member can't be added to this project. Go back and match people again.",
    );
  });
});
