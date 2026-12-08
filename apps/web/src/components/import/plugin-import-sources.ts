import type {
  PluginImportSourceDefinition,
  PluginImportSourceId,
} from "@/components/import/import-source-definitions";
import { PluginSourceLogo } from "@/components/import/source-logos/plugin-source-logo";
import type { InstalledPlugin } from "@/types/plugin";

export function toPluginImportSources(
  plugins: readonly InstalledPlugin[],
): PluginImportSourceDefinition[] {
  return plugins.flatMap((plugin) =>
    plugin.importSource && plugin.workspace?.enabled
      ? [
          {
            kind: "plugin" as const,
            id: `plugin:${plugin.id}` as PluginImportSourceId,
            pluginId: plugin.id,
            name: plugin.importSource.name,
            Logo: PluginSourceLogo,
            description: plugin.importSource.description,
            intro: plugin.importSource.intro,
            unit: plugin.importSource.unit,
            fields: plugin.importSource.fields,
            choices: plugin.importSource.choices,
          },
        ]
      : [],
  );
}
