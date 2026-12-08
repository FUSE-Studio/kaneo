import {
  IMPORT_SOURCES,
  type ImportSourceId,
} from "@/components/import/import-source-definitions";

const PLUGIN_SOURCE_ID = /^plugin:[a-z0-9][a-z0-9-]{0,63}$/;

export function isImportSourceId(value: unknown): value is ImportSourceId {
  return (
    IMPORT_SOURCES.some((source) => source.id === value) ||
    (typeof value === "string" && PLUGIN_SOURCE_ID.test(value))
  );
}
