import { describe, expect, it } from "vite-plus/test";
import { externalSourceName } from "@/components/activity/external-source-name";
import type { InstalledPlugin } from "@/types/plugin";

const asana: InstalledPlugin = {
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
};

describe("externalSourceName", () => {
  it("names built-in sources", () => {
    expect(externalSourceName("github")).toBe("GitHub");
    expect(externalSourceName("planka")).toBe("Planka");
    expect(externalSourceName(null)).toBeNull();
  });

  it("names plugin sources after their plugin, falling back to the id", () => {
    expect(externalSourceName("plugin:asana", [asana])).toBe("Asana");
    expect(
      externalSourceName("plugin:asana", [{ ...asana, importSource: null }]),
    ).toBe("Asana plugin");
    expect(externalSourceName("plugin:asana")).toBe("asana");
  });
});
