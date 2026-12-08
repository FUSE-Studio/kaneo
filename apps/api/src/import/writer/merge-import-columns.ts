import { createId } from "@paralleldrive/cuid2";
import { asc, eq, inArray } from "drizzle-orm";
import type db from "../../database";
import {
  columnTable,
  taskTable,
  workflowRuleTable,
} from "../../database/schema";
import { chunk } from "./chunk";
import { type ColumnMerge, planColumnMerge } from "./plan-column-merge";
import {
  type EmptyProjectColumn,
  planEmptyProjectColumns,
} from "./plan-empty-project-columns";
import type { ImportColumnPlan } from "./plan-import-columns";
import type { BoardColumn } from "./plan-import-tasks";
import type { ImportBoard } from "./write-import-columns";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function hasTasks(tx: Transaction, projectId: string) {
  const [task] = await tx
    .select({ id: taskTable.id })
    .from(taskTable)
    .where(eq(taskTable.projectId, projectId))
    .limit(1);
  return Boolean(task);
}

// A project with no tasks takes the source's board; see planEmptyProjectColumns.
async function adoptSourceColumns(
  tx: Transaction,
  plan: ImportColumnPlan,
  existing: readonly EmptyProjectColumn[],
): Promise<ColumnMerge> {
  const { matched, added, updated, dropped } = planEmptyProjectColumns(
    plan.columns,
    existing,
  );
  for (const batch of chunk(dropped)) {
    await tx.delete(columnTable).where(inArray(columnTable.id, batch));
  }
  for (const { id, position, isFinal } of updated) {
    await tx
      .update(columnTable)
      .set({ position, isFinal })
      .where(eq(columnTable.id, id));
  }
  return { matched, added };
}

// Importing into a project that already has tasks keeps its columns: imported
// columns join one with the same name, and the others are added after it.
export async function mergeImportColumns(
  tx: Transaction,
  projectId: string,
  plan: ImportColumnPlan,
): Promise<ImportBoard> {
  const columns = await tx
    .select({
      id: columnTable.id,
      slug: columnTable.slug,
      position: columnTable.position,
      isFinal: columnTable.isFinal,
    })
    .from(columnTable)
    .where(eq(columnTable.projectId, projectId))
    .orderBy(asc(columnTable.position));
  const ruled = new Set(
    (
      await tx
        .select({ columnId: workflowRuleTable.columnId })
        .from(workflowRuleTable)
        .where(eq(workflowRuleTable.projectId, projectId))
    ).map((rule) => rule.columnId),
  );
  const existing = columns.map((column) => ({
    ...column,
    hasRules: ruled.has(column.id),
  }));

  const empty = plan.columns.length > 0 && !(await hasTasks(tx, projectId));
  const { matched, added } = empty
    ? await adoptSourceColumns(tx, plan, existing)
    : planColumnMerge(plan.columns, existing);
  const rows = added.map((column) => ({
    key: column.key,
    row: {
      id: createId(),
      projectId,
      name: column.name,
      slug: column.slug,
      position: column.position,
      isFinal: column.isFinal,
    },
  }));
  for (const batch of chunk(rows.map(({ row }) => row))) {
    await tx.insert(columnTable).values(batch);
  }

  const byKey = new Map<string, BoardColumn>();
  for (const [key, column] of matched) {
    byKey.set(key, { id: column.id, slug: column.slug });
  }
  for (const { key, row } of rows)
    byKey.set(key, { id: row.id, slug: row.slug });

  const firstKey = plan.columns[0]?.key;
  const first = existing[0];
  return {
    byKey,
    fallback:
      (firstKey ? byKey.get(firstKey) : undefined) ??
      (first ? { id: first.id, slug: first.slug } : null),
    count: rows.length,
  };
}
