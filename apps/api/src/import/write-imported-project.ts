import type { ImportedProject } from "@kaneo/importers";
import { createId } from "@paralleldrive/cuid2";
import { publishEvent } from "../events";
import { prepareImportContent } from "./attachments/prepare-import-content";
import { discardStagedAttachments } from "./attachments/release-staged-attachments";
import { emptyStagedAttachments } from "./attachments/staged-attachments";
import type { ImportTarget } from "./target/resolve-import-target";
import { createImportProject } from "./writer/create-import-project";
import type { PersonLink } from "./writer/find-person-link";
import {
  type WrittenImportProject,
  writeIntoExistingProject,
} from "./writer/write-into-existing-project";
import { writeProjectContent } from "./writer/write-project-content";

export type WriteImportedProjectInput = {
  workspaceId: string;
  userId: string;
  source: string;
  project: ImportedProject;
  includeComments: boolean;
  target: ImportTarget | null;
  linkPeople: boolean;
  people: readonly PersonLink[];
  assetBaseUrl: string;
  /** Stops copying attachments; what was copied is deleted. */
  signal: AbortSignal;
  onProgress?: (message: string) => void;
};

export async function writeImportedProject(
  input: WriteImportedProjectInput,
): Promise<WrittenImportProject> {
  const { target } = input;
  const projectId = target?.id ?? createId();
  const attachments = emptyStagedAttachments();

  let written: WrittenImportProject;
  try {
    const { project, taskIds } = await prepareImportContent(attachments, {
      project: input.project,
      workspaceId: input.workspaceId,
      projectId,
      assetBaseUrl: input.assetBaseUrl,
      signal: input.signal,
      onProgress: input.onProgress,
    });
    const content = {
      workspaceId: input.workspaceId,
      userId: input.userId,
      source: input.source,
      project,
      includeComments: input.includeComments,
      linkPeople: input.linkPeople,
      people: input.people,
      taskIds,
      attachments,
    };
    written = target
      ? await writeIntoExistingProject(target, content)
      : await createImportProject(
          {
            id: projectId,
            workspaceId: input.workspaceId,
            name: project.name.trim() || "Untitled project",
            userId: input.userId,
            preferredKey: project.key,
          },
          async (tx, created) => ({
            projectId: created.id,
            projectSlug: created.slug,
            ...(await writeProjectContent(tx, {
              ...content,
              projectId: created.id,
              existing: false,
            })),
          }),
        );
  } catch (error) {
    await discardStagedAttachments(attachments).catch((cleanup: unknown) => {
      // The storage cleanup job removes them once their leases run out.
      console.error("Failed to discard imported attachments", {
        error: cleanup instanceof Error ? cleanup.name : typeof cleanup,
      });
    });
    throw error;
  }

  await publishEvent("project.updated", { projectId: written.projectId });

  return written;
}
