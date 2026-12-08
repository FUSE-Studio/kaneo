import type { ImportedProject } from "@kaneo/importers";
import { createId } from "@paralleldrive/cuid2";
import { attachToDescription } from "./attach-to-description";
import { stageImportAttachments } from "./stage-import-attachments";
import type { StagedAttachments } from "./staged-attachments";

export type PreparedContent = {
  project: ImportedProject;
  /** The ID chosen for each task, by its index in the project. */
  taskIds: readonly string[];
};

/**
 * Files are copied before the transaction that saves the project, so tasks
 * get their IDs first to name the files' storage keys. Descriptions then
 * point at the copies.
 */
export async function prepareImportContent(
  staged: StagedAttachments,
  input: {
    project: ImportedProject;
    workspaceId: string;
    projectId: string;
    assetBaseUrl: string;
    signal: AbortSignal;
    onProgress?: (message: string) => void;
  },
): Promise<PreparedContent> {
  const taskIds = input.project.tasks.map(() => createId());
  await stageImportAttachments(staged, {
    workspaceId: input.workspaceId,
    projectId: input.projectId,
    tasks: taskIds.flatMap((id, index) => {
      const attachments = input.project.tasks[index]?.attachments;
      return attachments?.length ? [{ index, id, attachments }] : [];
    }),
    assetBaseUrl: input.assetBaseUrl,
    signal: input.signal,
    onProgress: input.onProgress,
  });
  const project = {
    ...input.project,
    tasks: input.project.tasks.map((task, index) => {
      const placed = staged.placed.get(index);
      return placed
        ? {
            ...task,
            description: attachToDescription(task.description, placed),
          }
        : task;
    }),
  };
  return { project, taskIds };
}
