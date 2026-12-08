import { HTTPException } from "hono/http-exception";
import {
  type ImportTarget,
  resolveImportTarget,
} from "./resolve-import-target";

export type ImportTargets = {
  /** The existing project each source project goes into. Source projects without one become new projects. */
  bySource: ReadonlyMap<string, ImportTarget>;
  /** True when at least one source project becomes a new project. */
  createsNew: boolean;
};

export async function resolveImportTargets(
  workspaceId: string,
  userId: string,
  projectIds: readonly string[],
  targets: Readonly<Record<string, string>>,
): Promise<ImportTargets> {
  const selected = new Set(projectIds);
  if (Object.keys(targets).some((sourceId) => !selected.has(sourceId))) {
    throw new HTTPException(400, {
      message: "Choose existing projects only for the projects you selected.",
    });
  }

  const resolved = new Map<string, ImportTarget>();
  const bySource = new Map<string, ImportTarget>();
  for (const [sourceId, projectId] of Object.entries(targets)) {
    let target = resolved.get(projectId);
    if (!target) {
      target = await resolveImportTarget(workspaceId, userId, projectId);
      resolved.set(projectId, target);
    }
    bySource.set(sourceId, target);
  }
  return { bySource, createsNew: bySource.size < selected.size };
}
