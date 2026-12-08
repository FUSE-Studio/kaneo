import { describe, expect, it } from "vite-plus/test";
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

describe("toPluginImportSources", () => {
  it("lists import sources of plugins that are on in the workspace", () => {
    const sources = toPluginImportSources([
      plugin("asana"),
      plugin("off", {
        workspace: { enabled: false, settings: {}, configuredSecrets: [] },
      }),
      plugin("no-source", { importSource: null }),
    ]);
    expect(sources).toEqual([
      expect.objectContaining({
        kind: "plugin",
        id: "plugin:asana",
        pluginId: "asana",
        name: "Asana",
        fields: importSource.fields,
        choices: importSource.choices,
      }),
    ]);
  });
});
