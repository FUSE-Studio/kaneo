import type { ImportChoiceValues } from "@/components/import/initial-import-choices";

export type ImportProjectSelection = {
  projectIds: string[];
  includeComments: boolean;
  linkPeople: boolean;
  choices: ImportChoiceValues;
  /** Existing projects to import into, keyed by source project ID. */
  targets: Record<string, string>;
};
