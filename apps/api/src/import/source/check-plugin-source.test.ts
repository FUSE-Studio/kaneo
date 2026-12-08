import type { ImportSource } from "@kaneo/importers";
import { describe, expect, it } from "vite-plus/test";
import { checkPluginSource } from "./check-plugin-source";

function source(overrides: Partial<Record<keyof ImportSource, unknown>>) {
  return checkPluginSource(
    {
      listProjects: async () => [],
      readProject: async () => ({
        name: "P",
        columns: [],
        labels: [],
        tasks: [],
        relations: [],
        warnings: [],
      }),
      ...overrides,
    } as ImportSource,
    "Acme importer",
  );
}

const options = { includeComments: false, choices: {} };

describe("checkPluginSource", () => {
  it("passes valid projects through and drops unknown fields", async () => {
    const checked = source({
      listProjects: async () => [
        { id: "p1", name: "One", detail: "Team", extra: 1 },
      ],
    });
    expect(await checked.listProjects()).toEqual([
      { id: "p1", name: "One", detail: "Team" },
    ]);
  });

  it("names the plugin when a project id isn't text", async () => {
    const checked = source({
      listProjects: async () => [{ id: 7, name: "A" }],
    });
    await expect(checked.listProjects()).rejects.toMatchObject({
      name: "PluginOutputError",
      message: expect.stringMatching(
        /^The Acme importer plugin sent a project list Kaneo could not use at 0\.id: /,
      ),
    });
  });

  it("checks people and leaves listPeople out when the plugin has none", async () => {
    expect(source({}).listPeople).toBeUndefined();
    const checked = source({ listPeople: async () => [{ name: "No key" }] });
    await expect(
      checked.listPeople?.(["p1"], { choices: {} }),
    ).rejects.toMatchObject({ name: "PluginOutputError" });
  });

  it("refuses a project with duplicate task keys", async () => {
    const task = { key: "t1" };
    const checked = source({
      readProject: async () => ({ tasks: [task, task] }),
    });
    await expect(checked.readProject("p1", options)).rejects.toThrow(
      'The Acme importer plugin sent two tasks with the key "t1".',
    );
  });
});
