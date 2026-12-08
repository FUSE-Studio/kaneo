import { connectSource } from "@kaneo/importers";
import type { BuiltInImportConnectionInput } from "../schema";
import { resolveImportConnection } from "./resolve-import-connection";
import type { ResolvedImportSource } from "./resolved-import-source";
import { IMPORT_SOURCE_NAMES } from "./source-names";

export function resolveBuiltInSource(
  input: BuiltInImportConnectionInput,
): ResolvedImportSource {
  const { connection, secrets, credentialHint } =
    resolveImportConnection(input);
  return {
    sourceId: input.source,
    sourceName: IMPORT_SOURCE_NAMES[input.source],
    externalSource: input.source,
    secrets,
    credentialHint,
    parseChoices: () => ({}),
    connect: (options) => connectSource(connection, options),
  };
}
