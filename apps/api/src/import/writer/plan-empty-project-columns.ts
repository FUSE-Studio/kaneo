import type { ColumnMerge, ExistingColumn } from "./plan-column-merge";
import type { PlannedImportColumn } from "./plan-import-columns";

export type EmptyProjectColumn = ExistingColumn & {
  isFinal: boolean;
  /** Workflow rules point at it, so removing it would delete them. */
  hasRules: boolean;
};

export type ColumnUpdate = { id: string; position: number; isFinal: boolean };

export type EmptyProjectColumns = ColumnMerge & {
  /** Kept columns whose position or final setting changes. */
  updated: ColumnUpdate[];
  /** Columns to delete: unmatched, with no workflow rules. */
  dropped: string[];
};

/**
 * A project with no tasks yet takes the source's board, as a new project
 * would: columns with the same slug are reused, in the source's order and
 * with its final setting (each keeps its own name), and its other columns are
 * removed. A column with workflow rules is kept after
 * the source's columns, so its rules survive.
 */
export function planEmptyProjectColumns(
  planned: readonly PlannedImportColumn[],
  existing: readonly EmptyProjectColumn[],
): EmptyProjectColumns {
  const bySlug = new Map(existing.map((column) => [column.slug, column]));
  const matched = new Map<string, ExistingColumn>();
  const added: PlannedImportColumn[] = [];
  const updated: ColumnUpdate[] = [];
  const used = new Set<string>();

  // Planned slugs are unique, so each existing column matches at most once.
  planned.forEach((column, position) => {
    const same = bySlug.get(column.slug);
    if (!same) {
      added.push({ ...column, position });
      return;
    }
    used.add(same.id);
    matched.set(column.key, { id: same.id, slug: same.slug, position });
    if (same.position !== position || same.isFinal !== column.isFinal) {
      updated.push({ id: same.id, position, isFinal: column.isFinal });
    }
  });

  let next = planned.length;
  const dropped: string[] = [];
  for (const column of existing) {
    if (used.has(column.id)) continue;
    if (!column.hasRules) {
      dropped.push(column.id);
      continue;
    }
    const position = next++;
    if (column.position !== position) {
      updated.push({ id: column.id, position, isFinal: column.isFinal });
    }
  }
  return { matched, added, updated, dropped };
}
