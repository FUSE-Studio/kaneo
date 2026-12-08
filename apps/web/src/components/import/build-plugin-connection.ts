import type { PluginImportSourceDefinition } from "@/components/import/import-source-definitions";
import type { ImportConnection } from "@/fetchers/import/list-import-source-projects";

// Mirrors the server's checks for text and secret fields: blank counts as
// unset, and a required field without a default needs a value.
export function buildPluginConnection(
  source: Pick<PluginImportSourceDefinition, "pluginId" | "fields">,
  values: Readonly<Record<string, string>>,
): ImportConnection | null {
  const credentials: Record<string, string> = {};
  for (const [key, field] of Object.entries(source.fields)) {
    const value = values[key]?.trim() ?? "";
    if (value) {
      credentials[key] = value;
    } else if (
      field.required &&
      (field.type === "secret" || field.default === undefined)
    ) {
      return null;
    }
  }
  return { source: "plugin", pluginId: source.pluginId, credentials };
}
