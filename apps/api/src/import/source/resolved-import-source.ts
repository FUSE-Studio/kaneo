import type { ImportSource } from "@kaneo/importers";
import type { ImportConnectOptions } from "@kaneo/plugin-sdk/server";

export type ResolvedImportSource = {
  /** Stored on the import run: a built-in source ID, or plugin:<pluginId>. */
  sourceId: string;
  sourceName: string;
  /** Stored on imported comments and activity to say where they came from: a stable ID, never a display name. */
  externalSource: string;
  secrets: string[];
  credentialHint: string;
  /** Validates per-import choices and fills in defaults. Throws a 400 for an invalid value. */
  parseChoices(raw: Readonly<Record<string, unknown>>): Record<string, unknown>;
  connect(options: ImportConnectOptions): Promise<ImportSource>;
  /** Records an unexpected failure for the operator. Plugin sources log it under the plugin's name. */
  logError?(error: unknown): void;
};
