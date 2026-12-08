import type { ImportChoices, ImportFields } from "@kaneo/plugin-sdk";
import type { ComponentType } from "react";
import type { ImportUnit } from "@/components/import/import-unit-copy";
import { JiraLogo } from "@/components/import/source-logos/jira-logo";
import { KaneoLogo } from "@/components/import/source-logos/kaneo-logo";
import { LinearLogo } from "@/components/import/source-logos/linear-logo";
import { PlaneLogo } from "@/components/import/source-logos/plane-logo";
import { PlankaLogo } from "@/components/import/source-logos/planka-logo";
import type { SourceLogoProps } from "@/components/import/source-logos/source-logo-size";
import { TrelloLogo } from "@/components/import/source-logos/trello-logo";
import type { ImportConnection } from "@/fetchers/import/list-import-source-projects";

export type BuiltInImportSourceId = Exclude<
  ImportConnection["source"],
  "plugin"
>;

/** A source a plugin adds is identified by its plugin, as on the import run. */
export type PluginImportSourceId = `plugin:${string}`;

export type ImportSourceId = BuiltInImportSourceId | PluginImportSourceId;

export type BuiltInImportSource = {
  kind: "built-in";
  id: BuiltInImportSourceId;
  name: string;
  pickerNameKey?: string;
  Logo: ComponentType<SourceLogoProps>;
  descriptionKey: string;
  introKey: string;
  unit: ImportUnit;
};

export type PluginImportSourceDefinition = {
  kind: "plugin";
  id: PluginImportSourceId;
  pluginId: string;
  name: string;
  Logo: ComponentType<SourceLogoProps>;
  description: string | null;
  intro: string | null;
  unit: ImportUnit;
  fields: ImportFields;
  choices: ImportChoices;
};

export type ImportSourceDefinition =
  | BuiltInImportSource
  | PluginImportSourceDefinition;

export const IMPORT_SOURCES: BuiltInImportSource[] = [
  {
    kind: "built-in",
    id: "linear",
    name: "Linear",
    Logo: LinearLogo,
    descriptionKey: "settings:workspaceImport.sources.linear.description",
    introKey: "settings:workspaceImport.sources.linear.intro",
    unit: "team",
  },
  {
    kind: "built-in",
    id: "jira",
    name: "Jira",
    Logo: JiraLogo,
    descriptionKey: "settings:workspaceImport.sources.jira.description",
    introKey: "settings:workspaceImport.sources.jira.intro",
    unit: "project",
  },
  {
    kind: "built-in",
    id: "trello",
    name: "Trello",
    Logo: TrelloLogo,
    descriptionKey: "settings:workspaceImport.sources.trello.description",
    introKey: "settings:workspaceImport.sources.trello.intro",
    unit: "board",
  },
  {
    kind: "built-in",
    id: "plane",
    name: "Plane",
    Logo: PlaneLogo,
    descriptionKey: "settings:workspaceImport.sources.plane.description",
    introKey: "settings:workspaceImport.sources.plane.intro",
    unit: "project",
  },
  {
    kind: "built-in",
    id: "planka",
    name: "PLANKA",
    Logo: PlankaLogo,
    descriptionKey: "settings:workspaceImport.sources.planka.description",
    introKey: "settings:workspaceImport.sources.planka.intro",
    unit: "board",
  },
  {
    kind: "built-in",
    id: "kaneo",
    name: "Kaneo",
    pickerNameKey: "settings:workspaceImport.sources.kaneo.pickerName",
    Logo: KaneoLogo,
    descriptionKey: "settings:workspaceImport.sources.kaneo.description",
    introKey: "settings:workspaceImport.sources.kaneo.intro",
    unit: "project",
  },
];
