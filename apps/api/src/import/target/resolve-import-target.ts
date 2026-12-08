import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { projectTable } from "../../database/schema";
import { assertProjectAccess } from "../../project-access/assert-project-access";

export type ImportTarget = { id: string; slug: string };

export async function resolveImportTarget(
  workspaceId: string,
  userId: string,
  projectId: string,
): Promise<ImportTarget> {
  const [project] = await db
    .select({
      id: projectTable.id,
      slug: projectTable.slug,
      archivedAt: projectTable.archivedAt,
    })
    .from(projectTable)
    .where(
      and(
        eq(projectTable.id, projectId),
        eq(projectTable.workspaceId, workspaceId),
      ),
    );
  if (!project) {
    throw new HTTPException(404, {
      message: "The project to import into was not found in this workspace.",
    });
  }
  await assertProjectAccess(userId, project.id);
  if (project.archivedAt) {
    throw new HTTPException(400, {
      message: "Unarchive the project before importing into it.",
    });
  }
  return { id: project.id, slug: project.slug };
}
