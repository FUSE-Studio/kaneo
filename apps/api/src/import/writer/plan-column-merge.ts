import type { PlannedImportColumn } from "./plan-import-columns";

export type ExistingColumn = { id: string; slug: string; position: number };

export type ColumnMerge = {
  /** Imported column keys that land in a column the project already has. */
  matched: Map<string, ExistingColumn>;
  /** Columns to add after the project's own, in import order. */
  added: PlannedImportColumn[];
};

export function planColumnMerge(
  planned: readonly PlannedImportColumn[],
  existing: readonly ExistingColumn[],
): ColumnMerge {
  const bySlug = new Map(existing.map((column) => [column.slug, column]));
  let next =
    existing.reduce((last, column) => Math.max(last, column.position), -1) + 1;
  const matched = new Map<string, ExistingColumn>();
  const added: PlannedImportColumn[] = [];

  for (const column of planned) {
    const same = bySlug.get(column.slug);
    if (same) {
      matched.set(column.key, same);
    } else {
      added.push({ ...column, position: next++ });
    }
  }
  return { matched, added };
}
