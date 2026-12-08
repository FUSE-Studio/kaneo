import { randomUUID } from "node:crypto";
import { HTTPException } from "hono/http-exception";
import { and, eq, gt, inArray, or, sql } from "drizzle-orm";
import db from "../database";
import {
  assetTable,
  jobLeaseTable,
  projectTable,
  storageCleanupTable,
} from "../database/schema";
import {
  deleteOrphanedAsset,
  orphanLeaseName,
  pendingOrphanedAssets,
} from "./cleanup-assets";
import { deleteS3Object } from "./s3";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const BATCH = 500;

/** The lease the cleanup job respects before deleting a queued object. */
export function storageLeaseName(objectKey: string): string {
  return `storage-verification:${objectKey}`;
}

function batches<T>(items: readonly T[]): T[][] {
  const result: T[][] = [];
  for (let offset = 0; offset < items.length; offset += BATCH)
    result.push(items.slice(offset, offset + BATCH));
  return result;
}

/**
 * Queues an object for cleanup under a lease, before it is uploaded: if the
 * upload is never committed, the cleanup job deletes it once the lease ends.
 */
export async function reserveStorageObject(
  objectKey: string,
  owner: string,
  ttlMs: number,
): Promise<void> {
  await withStorageObject(objectKey, async (tx) => {
    await queueStorageCleanup(tx, [objectKey]);
    const lease = {
      name: storageLeaseName(objectKey),
      owner,
      expiresAt: new Date(Date.now() + ttlMs),
    };
    await tx
      .insert(jobLeaseTable)
      .values(lease)
      .onConflictDoUpdate({ target: jobLeaseTable.name, set: lease });
  });
}

/** Extends the owner's leases that have not run out yet. */
export async function renewStorageLeases(
  objectKeys: readonly string[],
  owner: string,
  ttlMs: number,
): Promise<void> {
  const expiresAt = new Date(Date.now() + ttlMs);
  for (const batch of batches(objectKeys.map(storageLeaseName))) {
    await db
      .update(jobLeaseTable)
      .set({ expiresAt })
      .where(
        and(
          inArray(jobLeaseTable.name, batch),
          eq(jobLeaseTable.owner, owner),
          gt(jobLeaseTable.expiresAt, new Date()),
        ),
      );
  }
}

/**
 * Ends the owner's leases. With `unexpired`, only leases still running count,
 * so a caller can tell whether the cleanup job may already have deleted an
 * object. Returns how many leases were ended.
 */
export async function releaseStorageLeases(
  tx: Pick<Transaction, "delete">,
  objectKeys: readonly string[],
  owner: string,
  { unexpired = false }: { unexpired?: boolean } = {},
): Promise<number> {
  let released = 0;
  for (const batch of batches(objectKeys.map(storageLeaseName))) {
    const rows = await tx
      .delete(jobLeaseTable)
      .where(
        and(
          inArray(jobLeaseTable.name, batch),
          eq(jobLeaseTable.owner, owner),
          unexpired ? gt(jobLeaseTable.expiresAt, new Date()) : undefined,
        ),
      )
      .returning({ name: jobLeaseTable.name });
    released += rows.length;
  }
  return released;
}

/** Takes objects off the cleanup queue, once something references them. */
export async function dequeueStorageCleanup(
  tx: Pick<Transaction, "delete">,
  objectKeys: readonly string[],
): Promise<void> {
  for (const batch of batches([...new Set(objectKeys)])) {
    await tx
      .delete(storageCleanupTable)
      .where(inArray(storageCleanupTable.objectKey, batch));
  }
}

export async function queueStorageCleanup(
  tx: Pick<typeof db, "insert">,
  keys: string[],
) {
  const uniqueKeys = [...new Set(keys)];
  if (!uniqueKeys.length) return;
  for (const batch of batches(uniqueKeys))
    await tx
      .insert(storageCleanupTable)
      .values(batch.map((objectKey) => ({ objectKey })))
      .onConflictDoNothing();
}

async function isVerifying(tx: Transaction, objectKey: string) {
  const verification = await tx.query.jobLeaseTable.findFirst({
    where: eq(jobLeaseTable.name, `storage-verification:${objectKey}`),
  });
  return verification && verification.expiresAt > new Date();
}

export async function retryStorageCleanup(): Promise<{ degraded: boolean }> {
  let degraded = false;
  const candidates = await pendingOrphanedAssets().catch(() => {
    degraded = true;
    console.error("Could not load orphaned attachments");
    return [];
  });
  for (const candidate of candidates) {
    try {
      await withStorageObject(candidate.objectKey, async (tx) => {
        if (await isVerifying(tx, candidate.objectKey)) return;
        if (await deleteOrphanedAsset(tx, candidate))
          await queueStorageCleanup(tx, [candidate.objectKey]);
      });
    } catch {
      // The transaction rolled back. Retry this lease on the next sweep.
      degraded = true;
      console.error("Could not check orphaned attachment");
    }
  }

  const ranked = db
    .select({
      objectKey: storageCleanupTable.objectKey,
      lastAttemptAt: storageCleanupTable.lastAttemptAt,
      rank: sql<number>`row_number() over (partition by ${storageCleanupTable.lastAttemptAt} is null order by coalesce(${storageCleanupTable.lastAttemptAt}, ${storageCleanupTable.createdAt}), ${storageCleanupTable.objectKey})`.as(
        "cleanup_rank",
      ),
    })
    .from(storageCleanupTable)
    .as("ranked_cleanup");
  const pending = await db
    .select()
    .from(ranked)
    .orderBy(ranked.rank, ranked.lastAttemptAt, ranked.objectKey)
    .limit(100);
  for (const item of pending) {
    await withStorageObject(item.objectKey, async (tx) => {
      const queued = await tx.query.storageCleanupTable.findFirst({
        where: eq(storageCleanupTable.objectKey, item.objectKey),
      });
      if (!queued) return;
      if (await isVerifying(tx, item.objectKey)) return;
      const [asset] = await tx
        .select({ id: assetTable.id })
        .from(assetTable)
        .where(eq(assetTable.objectKey, item.objectKey))
        .for("key share");
      const [background] = await tx
        .select({ id: projectTable.id })
        .from(projectTable)
        .where(eq(projectTable.backgroundObjectKey, item.objectKey))
        .for("key share");
      if (asset || background) {
        await tx
          .delete(storageCleanupTable)
          .where(eq(storageCleanupTable.objectKey, item.objectKey));
        return;
      }
      try {
        await deleteS3Object(item.objectKey);
        await tx
          .delete(storageCleanupTable)
          .where(eq(storageCleanupTable.objectKey, item.objectKey));
      } catch (error) {
        degraded = true;
        // Provider identifiers diagnose failures without exposing uploaded paths.
        const failure = error as {
          name?: string;
          code?: string;
          $metadata?: { httpStatusCode?: number };
        } | null;
        console.error("Storage cleanup failed", {
          name: failure?.name,
          code: failure?.code,
          status: failure?.$metadata?.httpStatusCode,
        });
        await tx
          .update(storageCleanupTable)
          .set({ lastAttemptAt: new Date() })
          .where(eq(storageCleanupTable.objectKey, item.objectKey));
      }
    });
  }
  return { degraded };
}

// Serialize reference changes, verification leases and deletion for this object only.
export async function withStorageObject<T>(
  objectKey: string,
  apply: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtext('storage-object'), hashtext(${objectKey}))`,
    );
    return apply(tx);
  });
}

// A durable lease protects the object while verification runs without a pooled connection.
export async function withVerifiedStorageObject<Verified, Result>(
  objectKey: string,
  verify: () => Promise<Verified>,
  apply: (tx: Transaction, verified: Verified) => Promise<Result>,
): Promise<Result> {
  const name = storageLeaseName(objectKey);
  const owner = randomUUID();
  const orphanName = orphanLeaseName(objectKey);
  const original = await withStorageObject(objectKey, async (tx) => {
    const current = await tx.query.jobLeaseTable.findFirst({
      where: eq(jobLeaseTable.name, name),
    });
    if (current && current.expiresAt > new Date())
      throw new HTTPException(503, {
        message: "Upload verification is already in progress.",
      });
    await tx
      .insert(jobLeaseTable)
      .values({ name, owner, expiresAt: new Date(Date.now() + 60_000) })
      .onConflictDoUpdate({
        target: jobLeaseTable.name,
        set: { owner, expiresAt: new Date(Date.now() + 60_000) },
      });
    // A concurrent edit can renew the same lease for the same asset. The
    // PostgreSQL row version distinguishes even renewals with identical dates.
    const [lease] = await tx
      .select({ owner: jobLeaseTable.owner, version: sql<string>`xmin::text` })
      .from(jobLeaseTable)
      .where(eq(jobLeaseTable.name, orphanName));
    return lease;
  });
  try {
    const verified = await verify();
    return await withStorageObject(objectKey, async (tx) => {
      const lease = await tx.query.jobLeaseTable.findFirst({
        where: eq(jobLeaseTable.name, name),
      });
      if (lease?.owner !== owner || lease.expiresAt <= new Date())
        throw new HTTPException(503, {
          message: "Upload verification expired; retry the upload.",
        });
      const result = await apply(tx, verified);
      await tx
        .delete(jobLeaseTable)
        .where(
          or(
            and(eq(jobLeaseTable.name, name), eq(jobLeaseTable.owner, owner)),
            original &&
              and(
                eq(jobLeaseTable.name, orphanName),
                eq(jobLeaseTable.owner, original.owner),
                sql`xmin::text = ${original.version}`,
              ),
          ),
        );
      return result;
    });
  } finally {
    await db
      .delete(jobLeaseTable)
      .where(and(eq(jobLeaseTable.name, name), eq(jobLeaseTable.owner, owner)));
  }
}
