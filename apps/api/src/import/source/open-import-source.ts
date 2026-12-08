import type { ImportSource } from "@kaneo/importers";
import { HTTPException } from "hono/http-exception";
import { createGuardedFetch } from "../guarded-fetch";
import type { ImportConnectionInput } from "../schema";
import {
  type DescribedImportError,
  describeImportError,
  isUnexpectedImportError,
} from "./describe-import-error";
import { resolveBuiltInSource } from "./resolve-built-in-source";
import { resolvePluginImportSource } from "./resolve-plugin-import-source";

export type OpenedImportSource = {
  sourceId: string;
  sourceName: string;
  externalSource: string;
  source: ImportSource;
  /** The import's choices, validated, with defaults filled in. */
  choices: Record<string, unknown>;
  describe(error: unknown): DescribedImportError;
  resetFailure(): void;
};

export function importHttpError({ status, message }: DescribedImportError) {
  return new HTTPException(status, { message });
}

export async function openImportSource(
  input: ImportConnectionInput,
  {
    workspaceId,
    signal,
    choices = {},
  }: {
    workspaceId: string;
    signal: AbortSignal;
    choices?: Readonly<Record<string, unknown>>;
  },
): Promise<OpenedImportSource> {
  const resolved =
    input.source === "plugin"
      ? await resolvePluginImportSource(input, workspaceId)
      : resolveBuiltInSource(input);
  // Before connecting, so a bad choice doesn't cost a sign-in.
  const parsedChoices = resolved.parseChoices(choices);
  const { sourceId, sourceName, externalSource } = resolved;
  const guard = createGuardedFetch(sourceName, { cancelSignal: signal });
  const describe = (error: unknown) => {
    if (resolved.logError && isUnexpectedImportError(error)) {
      resolved.logError(error);
    }
    return describeImportError(error, {
      sourceName,
      credentialHint: resolved.credentialHint,
      failure: guard.failure(),
      lastHost: guard.lastHost(),
      secrets: resolved.secrets,
    });
  };

  try {
    const source = await resolved.connect({ fetch: guard.fetch, signal });
    return {
      sourceId,
      sourceName,
      externalSource,
      source,
      choices: parsedChoices,
      describe,
      resetFailure: guard.reset,
    };
  } catch (error) {
    throw importHttpError(describe(error));
  }
}
