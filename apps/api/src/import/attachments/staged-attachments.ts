import type { ImportedAttachment } from "@kaneo/importers";
import { createId } from "@paralleldrive/cuid2";
import type { PlacedAttachment } from "./attach-to-description";

export type ImportedAsset = {
  id: string;
  taskId: string;
  objectKey: string;
  filename: string;
  mimeType: string;
  size: number;
  kind: "image" | "attachment";
};

export type StagedAttachments = {
  /** Holds the storage leases of this project's files. */
  owner: string;
  /** What to put in each task's description, by the task's index in the project. */
  placed: Map<number, PlacedAttachment[]>;
  assets: ImportedAsset[];
  /** Every storage key reserved for this project. */
  keys: string[];
  /** Keys whose upload failed partway, so an object may exist without an asset. */
  uncertain: string[];
  warnings: string[];
};

export type TaskAttachments = {
  /** The task's index in the imported project. */
  index: number;
  id: string;
  attachments: readonly ImportedAttachment[];
};

export function emptyStagedAttachments(): StagedAttachments {
  return {
    owner: `import:${createId()}`,
    placed: new Map(),
    assets: [],
    keys: [],
    uncertain: [],
    warnings: [],
  };
}
