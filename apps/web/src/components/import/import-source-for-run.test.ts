import { describe, expect, it } from "vite-plus/test";
import { importSourceForRun } from "@/components/import/import-source-for-run";
import { toPluginImportSources } from "@/components/import/plugin-import-sources";
import type { InstalledPlugin } from "@/types/plugin";

const importSource = {
  name: "Asana",
  description: "Projects and tasks",
  intro: null,
  unit: "project" as const,
  fields: { apiKey: { type: "secret" as const, label: "Token" } },
  choices: {
    archived: { type: "boolean" as const, label: "Archived tasks" },
  },
};

function plugin(
  id: string,
  overrides: Partial<InstalledPlugin> = {},
): InstalledPlugin {
  return {
    id,
    name: id,
    packageName: id,
    version: "1.0.0",
    description: null,
    official: true,
    settings: {},
    web: null,
    importSource,
    workspace: { enabled: true, settings: {}, configuredSecrets: [] },
    ...overrides,
  };
}

describe("importSourceForRun", () => {
  it("finds built-in and plugin sources", () => {
    const sources = toPluginImportSources([plugin("asana")]);
    expect(importSourceForRun(sources, "jira").name).toBe("Jira");
    expect(importSourceForRun(sources, "plugin:asana").name).toBe("Asana");
  });

  it("names a run's source after its plugin once the plugin is gone", () => {
    expect(importSourceForRun([], "plugin:acme")).toMatchObject({
      kind: "plugin",
      name: "acme",
      unit: "project",
    });
  });
});
