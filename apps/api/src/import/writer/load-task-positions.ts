import { eq, max } from "drizzle-orm";
import type db from "../../database";
import { taskTable } from "../../database/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** The last position per column, or per `status:<status>` for tasks without one, matching planImportTasks. */
export async function loadTaskPositions(
  tx: Transaction,
  projectId: string,
): Promise<Map<string, number>> {
  const rows = await tx
    .select({
      columnId: taskTable.columnId,
      status: taskTable.status,
      last: max(taskTable.position),
    })
    .from(taskTable)
    .where(eq(taskTable.projectId, projectId))
    .groupBy(taskTable.columnId, taskTable.status);

  const positions = new Map<string, number>();
  for (const { columnId, status, last } of rows) {
    const bucket = columnId ?? `status:${status}`;
    positions.set(bucket, Math.max(positions.get(bucket) ?? 0, last ?? 0));
  }
  return positions;
}
