import { describe, expect, it } from "vite-plus/test";
import { buildPluginConnection } from "@/components/import/build-plugin-connection";

const source = {
  pluginId: "acme",
  fields: {
    site: { type: "text", label: "Site", default: "acme.example" },
    team: { type: "text", label: "Team" },
    token: { type: "secret", label: "Token", required: true },
  },
} as const;

describe("buildPluginConnection", () => {
  it("waits for required fields", () => {
    expect(buildPluginConnection(source, { token: "  " })).toBeNull();
  });

  it("sends trimmed values and leaves blank ones out", () => {
    expect(
      buildPluginConnection(source, {
        site: " ",
        team: " ops ",
        token: " t-1 ",
      }),
    ).toEqual({
      source: "plugin",
      pluginId: "acme",
      credentials: { team: "ops", token: "t-1" },
    });
  });
});
