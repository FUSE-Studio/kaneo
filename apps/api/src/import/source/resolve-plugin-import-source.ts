import { parseSettings, readSettings } from "@kaneo/plugin-sdk";
import type { ImportSource } from "@kaneo/importers";
import { HTTPException } from "hono/http-exception";
import { createPluginLogger } from "../../plugin-host/context/logger";
import { getWorkspacePlugin } from "../../plugin-host/data/workspace-plugins";
import { resolvePluginEnabled } from "../../plugin-host/enablement/resolve-enabled";
import { getLoadedPlugin } from "../../plugin-host/registry";
import type { PluginImportConnectionInput } from "../schema";
import { checkPluginSource } from "./check-plugin-source";
import { pluginErrorDetails } from "./plugin-error-details";
import type { ResolvedImportSource } from "./resolved-import-source";

function firstError(
  schema: Readonly<Record<string, { label: string }>>,
  errors: Record<string, string>,
  fallback: string,
): string {
  const [key, reason] = Object.entries(errors)[0] ?? [];
  const label = key ? (schema[key]?.label ?? key) : fallback;
  return `${label}: ${reason ?? "Invalid value"}`;
}

export async function resolvePluginImportSource(
  { pluginId, credentials }: PluginImportConnectionInput,
  workspaceId: string,
): Promise<ResolvedImportSource> {
  const plugin = getLoadedPlugin(pluginId);
  const source = plugin?.server?.importSource;
  if (!plugin || !source) {
    throw new HTTPException(400, {
      message: "This import source is not installed on this server.",
    });
  }
  const row = await getWorkspacePlugin(plugin.id, workspaceId);
  if (!resolvePluginEnabled(plugin, row?.enabled)) {
    throw new HTTPException(400, {
      message: `Turn on the ${plugin.name} plugin in this workspace to import from ${source.name}.`,
    });
  }

  const parsed = parseSettings(source.fields, credentials);
  if (!parsed.ok) {
    throw new HTTPException(400, {
      message: firstError(source.fields, parsed.errors, "Credentials"),
    });
  }
  // Text and secret fields parse to text; a field left empty is left out.
  const values: Record<string, string> = Object.fromEntries(
    Object.entries(parsed.values).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
  const secrets = Object.entries(source.fields)
    .filter(([key, field]) => field.type === "secret" && key in values)
    .map(([key]) => values[key] as string);
  const log = createPluginLogger(plugin.id);

  return {
    sourceId: `plugin:${plugin.id}`,
    sourceName: source.name,
    externalSource: `plugin:${plugin.id}`,
    secrets,
    credentialHint: source.credentialHint ?? "Check the credentials.",
    parseChoices: (raw) => {
      const schema = source.choices ?? {};
      const result = parseSettings(schema, raw);
      if (!result.ok) {
        throw new HTTPException(400, {
          message: firstError(schema, result.errors, "Choices"),
        });
      }
      return readSettings(schema, result.values);
    },
    connect: async (options): Promise<ImportSource> =>
      checkPluginSource(await source.connect(values, options), plugin.name),
    logError: (error) =>
      log.error("Import source failed", pluginErrorDetails(error, secrets)),
  };
}
