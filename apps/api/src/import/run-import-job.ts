import type { ImportedProject } from "@kaneo/importers";
import { HTTPException } from "hono/http-exception";
import {
  failUnfinishedProjects,
  type ImportRunProject,
} from "./import-run-project";
import { logImportError } from "./log-import-error";
import {
  createImportRunStore,
  type ImportRunStore,
} from "./runs/import-run-store";
import { createProgressThrottle } from "./runs/progress-throttle";
import type { OpenedImportSource } from "./source/open-import-source";
import type { ImportTarget } from "./target/resolve-import-target";
import { writeImportedProject } from "./write-imported-project";
import type { PersonLink } from "./writer/find-person-link";

export type ImportJobState = { projects: ImportRunProject[] };

export type ImportJob = {
  runId: string;
  workspaceId: string;
  userId: string;
  includeComments: boolean;
  choices: Record<string, unknown>;
  /** The existing project each source project goes into; the others become new projects. */
  targets: ReadonlyMap<string, ImportTarget>;
  linkPeople: boolean;
  people: readonly PersonLink[];
  /** The API's public URL, ending in /api, for links to copied attachments. */
  assetBaseUrl: string;
  opened: OpenedImportSource;
  state: ImportJobState;
  signal: AbortSignal;
};

const HEARTBEAT_MS = 20_000;
const STOPPED = "The import was stopped.";
const UNEXPECTED = "The import stopped because of an unexpected error.";
const SAVE_FAILED = "Kaneo could not save this project.";

function stopReason(signal: AbortSignal) {
  return signal.reason instanceof Error ? signal.reason.message : STOPPED;
}

function updateProject(
  job: ImportJob,
  index: number,
  changes: Partial<ImportRunProject>,
) {
  job.state.projects = job.state.projects.map((project, position) =>
    position === index ? { ...project, ...changes } : project,
  );
  return job.state.projects;
}

async function readSourceProject(
  job: ImportJob,
  store: ImportRunStore,
  sourceId: string,
): Promise<ImportedProject> {
  const progress = createProgressThrottle((message) => {
    void store.save({ message });
  });
  job.opened.resetFailure();
  try {
    return await job.opened.source.readProject(sourceId, {
      includeComments: job.includeComments,
      choices: job.choices,
      onProgress: progress.report,
      signal: job.signal,
    });
  } finally {
    progress.cancel();
  }
}

async function importProject(
  job: ImportJob,
  store: ImportRunStore,
  index: number,
) {
  const entry = job.state.projects[index];
  if (!entry) return;

  await store.save({
    message: `Reading ${entry.name}`,
    projects: updateProject(job, index, { status: "running" }),
  });

  let project: ImportedProject;
  try {
    project = await readSourceProject(job, store, entry.sourceId);
  } catch (error) {
    if (job.signal.aborted) return;
    await store.save({
      projects: updateProject(job, index, {
        status: "failed",
        error: job.opened.describe(error).message,
      }),
    });
    return;
  }

  await store.save({ message: `Saving ${entry.name}` });

  // Copying attachments reports progress before the project is saved.
  const progress = createProgressThrottle((message) => {
    void store.save({ message });
  });
  try {
    const written = await writeImportedProject({
      workspaceId: job.workspaceId,
      userId: job.userId,
      source: job.opened.externalSource,
      project,
      includeComments: job.includeComments,
      target: job.targets.get(entry.sourceId) ?? null,
      linkPeople: job.linkPeople,
      people: job.people,
      assetBaseUrl: job.assetBaseUrl,
      signal: job.signal,
      onProgress: progress.report,
    });
    await store.save({
      projects: updateProject(job, index, {
        status: "completed",
        error: null,
        ...written,
      }),
    });
  } catch (error) {
    // The run fails its unfinished projects with the reason it stopped.
    if (job.signal.aborted) return;
    if (!(error instanceof HTTPException)) {
      logImportError("Failed to save an imported project", job.runId, error);
    }
    await store.save({
      projects: updateProject(job, index, {
        status: "failed",
        error: error instanceof HTTPException ? error.message : SAVE_FAILED,
      }),
    });
  } finally {
    progress.cancel();
  }
}

export async function runImportJob(job: ImportJob): Promise<void> {
  const store = createImportRunStore(job.runId);
  const heartbeat = setInterval(() => {
    void store.save({});
  }, HEARTBEAT_MS);
  heartbeat.unref?.();

  let error: string | null = null;
  try {
    for (let index = 0; index < job.state.projects.length; index++) {
      if (job.signal.aborted || store.isDetached()) break;
      await importProject(job, store, index);
    }
    if (job.signal.aborted) error = stopReason(job.signal);
  } catch (unexpected) {
    logImportError("Import run failed", job.runId, unexpected);
    error = UNEXPECTED;
  } finally {
    clearInterval(heartbeat);
  }

  if (error) {
    job.state.projects = failUnfinishedProjects(job.state.projects, error);
  }
  await store.finish({
    status: error ? "failed" : "completed",
    error,
    message: null,
    projects: job.state.projects,
    finishedAt: new Date(),
  });
}
