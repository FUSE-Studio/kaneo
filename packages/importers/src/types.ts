import type { FetchLike } from "@kaneo/plugin-sdk";

// The import model is the plugin SDK's, so built-in sources and plugins
// cannot drift apart.
export type {
  FetchLike,
  ImportChoiceValues,
  ImportedAttachment,
  ImportedColumn,
  ImportedComment,
  ImportedLabel,
  ImportedPerson,
  ImportedPriority,
  ImportedProject,
  ImportedRelation,
  ImportedRelationType,
  ImportedTask,
  ImportSource,
  ReadProjectOptions,
  SourcePerson,
  SourceProject,
} from "@kaneo/plugin-sdk";

export type ConnectOptions = {
  fetch?: FetchLike;
  signal?: AbortSignal;
};
