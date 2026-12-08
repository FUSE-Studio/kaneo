import { HTTPException } from "hono/http-exception";
import { claimPeopleListing } from "../people/people-listing-lock";
import { loadImportCandidates } from "../people/load-import-candidates";
import { toImportPeople } from "../people/to-import-people";
import type { ImportConnectionInput } from "../schema";
import {
  importHttpError,
  openImportSource,
} from "../source/open-import-source";
import { resolveImportTargets } from "../target/resolve-import-targets";

// Listing people pages through every selected project's tasks.
const LIST_TIMEOUT_MS = 180_000;

type ListImportPeopleInput = {
  workspaceId: string;
  userId: string;
  connection: ImportConnectionInput;
  projectIds: string[];
  targets: Record<string, string>;
  choices: Record<string, unknown>;
  /** Aborts when the client goes away, so an abandoned listing stops crawling the source. */
  requestSignal: AbortSignal;
};

async function listImportPeople({
  workspaceId,
  userId,
  connection,
  projectIds,
  targets,
  choices,
  requestSignal,
}: ListImportPeopleInput) {
  const resolvedTargets = await resolveImportTargets(
    workspaceId,
    userId,
    projectIds,
    targets,
  );
  const members = await loadImportCandidates(
    workspaceId,
    userId,
    resolvedTargets,
  );

  const release = claimPeopleListing(workspaceId);
  if (!release) {
    throw new HTTPException(409, {
      message:
        "Kaneo is already listing people for this workspace. Wait for it to finish.",
    });
  }
  try {
    const signal = AbortSignal.any([
      requestSignal,
      AbortSignal.timeout(LIST_TIMEOUT_MS),
    ]);
    const opened = await openImportSource(connection, {
      workspaceId,
      signal,
      choices,
    });
    const { listPeople } = opened.source;
    if (!listPeople) return { people: [], members };

    try {
      const people = await listPeople.call(opened.source, projectIds, {
        choices: opened.choices,
        signal,
      });
      return { people: toImportPeople(people, members), members };
    } catch (error) {
      throw importHttpError(opened.describe(error));
    }
  } finally {
    release();
  }
}

export default listImportPeople;
