import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { resolveImportTarget } from "./resolve-import-target";
import { resolveImportTargets } from "./resolve-import-targets";

vi.mock("./resolve-import-target", () => ({
  resolveImportTarget: vi.fn(async (_workspaceId, _userId, projectId) => ({
    id: projectId,
    slug: projectId.toUpperCase(),
  })),
}));

afterEach(() => {
  vi.clearAllMocks();
});

describe("resolveImportTargets", () => {
  it("refuses a target for a project that wasn't selected", async () => {
    await expect(
      resolveImportTargets("ws", "u", ["a"], { b: "kp-1" }),
    ).rejects.toMatchObject({
      status: 400,
      message: "Choose existing projects only for the projects you selected.",
    });
  });

  it("looks each target up once and reports whether any project is new", async () => {
    const targets = await resolveImportTargets("ws", "u", ["a", "b", "c"], {
      a: "kp-1",
      b: "kp-1",
    });

    expect(resolveImportTarget).toHaveBeenCalledTimes(1);
    expect(targets.bySource.get("b")).toEqual({ id: "kp-1", slug: "KP-1" });
    expect(targets.createsNew).toBe(true);

    const all = await resolveImportTargets("ws", "u", ["a"], { a: "kp-2" });
    expect(all.createsNew).toBe(false);
  });
});
