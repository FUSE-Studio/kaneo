import type { InstalledPlugin } from "@/types/plugin";

const SOURCE_NAMES: Record<string, string> = {
  github: "GitHub",
  gitea: "Gitea",
  gitlab: "GitLab",
  planka: "Planka",
  trello: "Trello",
  jira: "Jira",
  plane: "Plane",
  linear: "Linear",
  kaneo: "Kaneo",
};

/**
 * Plugin imports record `plugin:<id>`, so the name follows the plugin and a
 * plugin can't pass itself off as a built-in source.
 */
export function externalSourceName(
  source: string | null | undefined,
  plugins: readonly InstalledPlugin[] = [],
): string | null {
  if (!source) return null;
  if (source.startsWith("plugin:")) {
    const pluginId = source.slice("plugin:".length);
    const plugin = plugins.find((candidate) => candidate.id === pluginId);
    return plugin?.importSource?.name ?? plugin?.name ?? pluginId;
  }
  return SOURCE_NAMES[source] ?? source;
}
