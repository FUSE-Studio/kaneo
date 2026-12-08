import type { TFunction } from "i18next";
import { describe, expect, it } from "vite-plus/test";
import { IMPORT_SOURCES } from "@/components/import/import-source-definitions";
import { importSourceText } from "@/components/import/import-source-text";
import { toPluginImportSources } from "@/components/import/plugin-import-sources";

const t = ((key: string) => `t:${key}`) as unknown as TFunction;

describe("importSourceText", () => {
  it("translates built-in sources, using the picker name when there is one", () => {
    const kaneo = IMPORT_SOURCES.find((source) => source.id === "kaneo");
    const jira = IMPORT_SOURCES.find((source) => source.id === "jira");
    if (!kaneo || !jira) throw new Error("missing built-in source");

    expect(importSourceText(kaneo, t).pickerName).toBe(
      "t:settings:workspaceImport.sources.kaneo.pickerName",
    );
    expect(importSourceText(jira, t)).toEqual({
      pickerName: "Jira",
      description: "t:settings:workspaceImport.sources.jira.description",
      intro: "t:settings:workspaceImport.sources.jira.intro",
    });
  });

  it("uses a plugin source's own text, with empty strings for missing text", () => {
    const [source] = toPluginImportSources([
      {
        id: "asana",
        name: "Asana plugin",
        packageName: "kaneo-plugin-asana",
        version: "1.0.0",
        description: null,
        official: false,
        settings: {},
        web: null,
        importSource: {
          name: "Asana",
          description: null,
          intro: null,
          unit: "project",
          fields: {},
          choices: {},
        },
        workspace: { enabled: true, settings: {}, configuredSecrets: [] },
      },
    ]);
    if (!source) throw new Error("missing plugin source");

    expect(importSourceText(source, t)).toEqual({
      pickerName: "Asana",
      description: "",
      intro: "",
    });
  });
});
