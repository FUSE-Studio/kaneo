import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import db from "../../database";
import { projectTable } from "../../database/schema";
import type { ImportCounts } from "../import-run-project";
import type { ImportTarget } from "../target/resolve-import-target";
import {
  type ProjectContentInput,
  writeProjectContent,
} from "./write-project-content";

export type WrittenImportProject = {
  projectId: string;
  projectSlug: string;
  counts: ImportCounts;
  warnings: string[];
};

export async function writeIntoExistingProject(
  target: ImportTarget,
  input: Omit<ProjectContentInput, "projectId" | "existing">,
): Promise<WrittenImportProject> {
  return db.transaction(async (tx) => {
    // Locks the project row so task numbers and positions cannot race with
    // tasks people create while the import is saving.
    const [locked] = await tx
      .select({ id: projectTable.id, archivedAt: projectTable.archivedAt })
      .from(projectTable)
      .where(eq(projectTable.id, target.id))
      .for("update");
    if (!locked || locked.archivedAt) {
      throw new HTTPException(409, {
        message: "The project to import into was deleted or archived.",
      });
    }
    return {
      projectId: target.id,
      projectSlug: target.slug,
      ...(await writeProjectContent(tx, {
        ...input,
        projectId: target.id,
        existing: true,
      })),
    };
  });
}
