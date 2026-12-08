import { HTTPException } from "hono/http-exception";
import db from "../../database";
import {
  dequeueStorageCleanup,
  releaseStorageLeases,
} from "../../storage/cleanup-queue";
import { deleteS3Object } from "../../storage/s3";
import type { StagedAttachments } from "./staged-attachments";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Runs in the transaction that saves the project and its asset rows: the
 * uploaded files are kept. A key whose upload failed partway stays queued, so
 * the cleanup job removes anything it left.
 */
export async function keepStagedAttachments(
  tx: Transaction,
  staged: StagedAttachments,
): Promise<void> {
  if (staged.keys.length === 0) return;
  // A lease that ran out lets the cleanup job delete its file, so the asset
  // rows would point at nothing.
  const held = await releaseStorageLeases(tx, staged.keys, staged.owner, {
    unexpired: true,
  });
  if (held < staged.keys.length) {
    throw new HTTPException(503, {
      message:
        "Copying the attachments took too long for Kaneo to keep them. Import the project again.",
    });
  }
  const uncertain = new Set(staged.uncertain);
  await dequeueStorageCleanup(
    tx,
    staged.keys.filter((key) => !uncertain.has(key)),
  );
}

/**
 * The project was not saved: delete its uploaded files now, and leave any the
 * storage refused to delete to the cleanup job.
 */
export async function discardStagedAttachments(
  staged: StagedAttachments,
): Promise<void> {
  if (staged.keys.length === 0) return;
  const deleted: string[] = [];
  for (const key of staged.keys) {
    try {
      await deleteS3Object(key);
      deleted.push(key);
    } catch {
      // Stays queued for the cleanup job.
    }
  }
  await db.transaction(async (tx) => {
    await releaseStorageLeases(tx, staged.keys, staged.owner);
    await dequeueStorageCleanup(tx, deleted);
  });
}
