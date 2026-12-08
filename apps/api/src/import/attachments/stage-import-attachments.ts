import type { ImportedAttachment } from "@kaneo/importers";
import { createId } from "@paralleldrive/cuid2";
import {
  renewStorageLeases,
  reserveStorageObject,
} from "../../storage/cleanup-queue";
import { describeStorageError } from "../../storage/describe-storage-error";
import {
  buildTaskAssetKey,
  getMaxImageUploadBytes,
  isImageContentType,
  isStorageConfigured,
  putStorageObject,
} from "../../storage/s3";
import type { PlacedAttachment } from "./attach-to-description";
import {
  type AttachmentProblems,
  attachmentWarnings,
} from "./attachment-warnings";
import { readAttachmentBody } from "./read-attachment-body";
import type {
  ImportedAsset,
  StagedAttachments,
  TaskAttachments,
} from "./staged-attachments";

// If the server stops, the cleanup job deletes the files once their leases
// run out. While copying, the leases are renewed well before that.
const LEASE_MS = 60 * 60 * 1000;
const RENEW_MS = 10 * 60 * 1000;
const FILE_TIMEOUT_MS = 2 * 60 * 1000;
const PROGRESS_STEP = 5;

type StageContext = {
  staged: StagedAttachments;
  problems: AttachmentProblems;
  workspaceId: string;
  projectId: string;
  assetBaseUrl: string;
  storage: boolean;
  signal: AbortSignal;
};

function asLink(attachment: ImportedAttachment): PlacedAttachment {
  return {
    kind: "link",
    name: attachment.name,
    url: attachment.url ?? null,
    ...(attachment.replaces ? { replaces: attachment.replaces } : {}),
  };
}

async function stageAttachment(
  context: StageContext,
  taskId: string,
  attachment: ImportedAttachment,
): Promise<PlacedAttachment> {
  const { staged, problems, signal } = context;
  const { download } = attachment;
  if (!download) return asLink(attachment);
  if (!context.storage) {
    problems.noStorage++;
    return asLink(attachment);
  }
  if (attachment.size !== undefined && attachment.size > problems.maxBytes) {
    problems.tooLarge++;
    return asLink(attachment);
  }

  const body = await readAttachmentBody(
    (fileSignal) => download.call(attachment, { signal: fileSignal }),
    {
      maxBytes: problems.maxBytes,
      signal: AbortSignal.any([signal, AbortSignal.timeout(FILE_TIMEOUT_MS)]),
      fallbackType: attachment.mimeType,
    },
  );
  signal.throwIfAborted();
  if (!body.ok) {
    problems[body.reason === "too-large" ? "tooLarge" : "failed"]++;
    return asLink(attachment);
  }

  const objectKey = buildTaskAssetKey({
    workspaceId: context.workspaceId,
    projectId: context.projectId,
    taskId,
    surface: "description",
    filename: attachment.name,
    contentType: body.contentType,
  });
  await reserveStorageObject(objectKey, staged.owner, LEASE_MS);
  staged.keys.push(objectKey);
  try {
    await putStorageObject(objectKey, body.bytes, body.contentType);
  } catch (error) {
    staged.uncertain.push(objectKey);
    problems.notStored++;
    console.error(
      "Failed to store an imported attachment",
      describeStorageError(error),
    );
    return asLink(attachment);
  }

  const image = isImageContentType(body.contentType);
  const asset: ImportedAsset = {
    id: createId(),
    taskId,
    objectKey,
    filename: attachment.name,
    mimeType: body.contentType,
    size: body.bytes.byteLength,
    kind: image ? "image" : "attachment",
  };
  staged.assets.push(asset);
  return {
    kind: image ? "image" : "file",
    name: attachment.name,
    url: `${context.assetBaseUrl}/asset/${asset.id}`,
    mimeType: asset.mimeType,
    size: asset.size,
    ...(attachment.replaces ? { replaces: attachment.replaces } : {}),
  };
}

/**
 * Copies the files of a project's tasks into storage before the project is
 * saved, since storage can't join the database transaction. Each key is
 * queued for cleanup under a lease first, so a crash leaves nothing behind.
 * Records into `staged` as it goes, so a caller can discard what was copied
 * if this throws.
 */
export async function stageImportAttachments(
  staged: StagedAttachments,
  {
    workspaceId,
    projectId,
    tasks,
    assetBaseUrl,
    signal,
    onProgress,
  }: {
    workspaceId: string;
    projectId: string;
    tasks: readonly TaskAttachments[];
    assetBaseUrl: string;
    signal: AbortSignal;
    onProgress?: (message: string) => void;
  },
): Promise<void> {
  const total = tasks.reduce((sum, task) => sum + task.attachments.length, 0);
  if (total === 0) return;

  const context: StageContext = {
    staged,
    problems: {
      noStorage: 0,
      tooLarge: 0,
      failed: 0,
      notStored: 0,
      maxBytes: getMaxImageUploadBytes(),
    },
    workspaceId,
    projectId,
    assetBaseUrl,
    storage: isStorageConfigured(),
    signal,
  };
  let done = 0;
  let renewedAt = Date.now();

  for (const task of tasks) {
    const placed: PlacedAttachment[] = [];
    for (const attachment of task.attachments) {
      signal.throwIfAborted();
      done++;
      if (done % PROGRESS_STEP === 0 || done === total) {
        onProgress?.(`Copying attachments (${done} of ${total})`);
      }
      if (Date.now() - renewedAt > RENEW_MS) {
        await renewStorageLeases(staged.keys, staged.owner, LEASE_MS);
        renewedAt = Date.now();
      }
      try {
        placed.push(await stageAttachment(context, task.id, attachment));
      } catch (error) {
        if (signal.aborted) throw error;
        // A bad entry from the source, or a failed reservation: link it.
        context.problems.failed++;
        placed.push(asLink(attachment));
      }
    }
    if (placed.length > 0) staged.placed.set(task.index, placed);
  }

  // A full lease for saving the project.
  await renewStorageLeases(staged.keys, staged.owner, LEASE_MS);
  staged.warnings = attachmentWarnings(context.problems);
}
