import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { getWorkspacePlugin } from "../../plugin-host/data/workspace-plugins";
import {
  clearLoadedPlugins,
  registerLoadedPlugin,
} from "../../plugin-host/registry";
import type { LoadedPlugin } from "../../plugin-host/types";
import { resolvePluginImportSource } from "./resolve-plugin-import-source";

vi.mock("../../plugin-host/data/workspace-plugins", () => ({
  getWorkspacePlugin: vi.fn(),
}));

const connect = vi.fn(async () => ({
  listProjects: async () => [],
  readProject: async () => {
    throw new Error("not used");
  },
}));

function acme(overrides: Partial<LoadedPlugin> = {}): LoadedPlugin {
  return {
    id: "acme",
    name: "Acme importer",
    packageName: "kaneo-plugin-acme",
    version: "1.0.0",
    description: null,
    official: false,
    settings: {},
    options: undefined,
    web: null,
    server: {
      routes: {} as never,
      webhooks: {} as never,
      handlers: new Map(),
      importSource: {
        name: "Acme",
        fields: {
          site: { type: "text", label: "Site", required: true },
          token: { type: "secret", label: "API token", required: true },
        },
        choices: {
          archived: { type: "boolean", label: "Archived tasks" },
          completed: {
            type: "select",
            label: "Completed tasks",
            options: [
              { value: "skip", label: "Skip" },
              { value: "all", label: "All" },
            ],
            default: "skip",
          },
        },
        connect,
      },
    },
    ...overrides,
  };
}

const connection = (credentials: Record<string, string>) => ({
  source: "plugin" as const,
  pluginId: "acme",
  credentials,
});

async function rejection(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toMatchObject({ status: 400 });
  return (error as Error).message;
}

afterEach(() => {
  clearLoadedPlugins();
  vi.clearAllMocks();
});

describe("resolvePluginImportSource", () => {
  it("refuses a plugin that is not installed or adds no import source", async () => {
    expect(
      await rejection(resolvePluginImportSource(connection({}), "ws-1")),
    ).toBe("This import source is not installed on this server.");

    registerLoadedPlugin(acme({ server: null }));
    expect(
      await rejection(resolvePluginImportSource(connection({}), "ws-1")),
    ).toBe("This import source is not installed on this server.");
  });

  it("refuses a plugin that is off in the workspace", async () => {
    registerLoadedPlugin(acme());
    vi.mocked(getWorkspacePlugin).mockResolvedValue(undefined);

    expect(
      await rejection(
        resolvePluginImportSource(
          connection({ site: "a", token: "secret-1" }),
          "ws-1",
        ),
      ),
    ).toBe(
      "Turn on the Acme importer plugin in this workspace to import from Acme.",
    );
    expect(getWorkspacePlugin).toHaveBeenCalledWith("acme", "ws-1");
  });

  it("names the first field that is missing", async () => {
    registerLoadedPlugin(acme({ official: true }));

    expect(
      await rejection(
        resolvePluginImportSource(connection({ site: "a" }), "ws-1"),
      ),
    ).toBe("API token: Required");
  });

  it("connects with the validated values and treats secret fields as secrets", async () => {
    registerLoadedPlugin(acme());
    vi.mocked(getWorkspacePlugin).mockResolvedValue({
      pluginId: "acme",
      enabled: true,
      settings: {},
    });

    const resolved = await resolvePluginImportSource(
      connection({ site: "acme.example", token: "secret-1", extra: "x" }),
      "ws-1",
    );
    expect(resolved).toMatchObject({
      sourceId: "plugin:acme",
      sourceName: "Acme",
      externalSource: "plugin:acme",
      secrets: ["secret-1"],
      credentialHint: "Check the credentials.",
    });

    const options = { fetch: vi.fn(), signal: new AbortController().signal };
    const opened = await resolved.connect(options);
    expect(await opened.listProjects()).toEqual([]);
    expect(connect).toHaveBeenCalledWith(
      { site: "acme.example", token: "secret-1" },
      options,
    );
  });

  it("validates choices and fills in their defaults", async () => {
    registerLoadedPlugin(acme({ official: true }));
    const resolved = await resolvePluginImportSource(
      connection({ site: "a", token: "b" }),
      "ws-1",
    );

    expect(resolved.parseChoices({})).toEqual({
      archived: false,
      completed: "skip",
    });
    expect(resolved.parseChoices({ completed: "all", other: true })).toEqual({
      archived: false,
      completed: "all",
    });
    expect(() => resolved.parseChoices({ completed: "some" })).toThrow(
      "Completed tasks: Choose one of the listed options",
    );
  });
});
