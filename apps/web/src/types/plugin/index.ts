import type {
  ImportChoices,
  ImportFields,
  ImportUnit,
  SettingsSchema,
} from "@kaneo/plugin-sdk";

export type PluginWebAssets = {
  entry: string;
  styles: string | null;
};

export type PluginWorkspaceState = {
  enabled: boolean;
  settings: Record<string, unknown>;
  configuredSecrets: string[];
};

export type PluginImportSource = {
  name: string;
  description: string | null;
  intro: string | null;
  unit: ImportUnit;
  fields: ImportFields;
  choices: ImportChoices;
};

export type InstalledPlugin = {
  id: string;
  name: string;
  packageName: string;
  version: string;
  description: string | null;
  official: boolean;
  settings: SettingsSchema;
  web: PluginWebAssets | null;
  importSource: PluginImportSource | null;
  workspace: PluginWorkspaceState | null;
};

export type InstalledPluginsResponse = {
  plugins: InstalledPlugin[];
};

export type UpdatePluginWorkspaceRequest = {
  enabled?: boolean;
  settings?: Record<string, unknown>;
};
