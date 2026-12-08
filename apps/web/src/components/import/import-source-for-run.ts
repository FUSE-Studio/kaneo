import {
  IMPORT_SOURCES,
  type ImportSourceDefinition,
} from "@/components/import/import-source-definitions";
import { PluginSourceLogo } from "@/components/import/source-logos/plugin-source-logo";

/**
 * Past runs keep their source after its plugin is turned off or removed, so
 * name it after the plugin instead of failing.
 */
export function importSourceForRun(
  sources: readonly ImportSourceDefinition[],
  id: string,
): ImportSourceDefinition {
  const found = sources.find((source) => source.id === id);
  if (found) return found;
  const builtIn = IMPORT_SOURCES.find((source) => source.id === id);
  if (builtIn) return builtIn;
  const pluginId = id.replace(/^plugin:/, "");
  return {
    kind: "plugin",
    id: `plugin:${pluginId}`,
    pluginId,
    name: pluginId,
    Logo: PluginSourceLogo,
    description: null,
    intro: null,
    unit: "project",
    fields: {},
    choices: {},
  };
}
