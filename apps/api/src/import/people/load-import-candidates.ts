import { and, eq, sql } from "drizzle-orm";
import db from "../../database";
import {
  userTable,
  workspaceMemberAccessTable,
  workspaceUserTable,
} from "../../database/schema";
import { filterUsersWithProjectAccess } from "../../project-access/filter-users-with-project-access";
import type { ImportTargets } from "../target/resolve-import-targets";
import type { AssignableMember } from "../writer/member-lookup";

/**
 * The members imported people can be matched to, since a person's work can
 * land in any of the import's projects: members with access to every existing
 * target project and, when the import creates projects, whose access is not
 * limited to selected projects. The importer gets access to what they create.
 */
export async function loadImportCandidates(
  workspaceId: string,
  importerId: string,
  targets: ImportTargets,
): Promise<AssignableMember[]> {
  const members = await db
    .select({
      id: userTable.id,
      name: userTable.name,
      email: userTable.email,
      unrestricted: sql<boolean>`(
        ${workspaceMemberAccessTable.projectAccess} IS NULL
        OR ${workspaceMemberAccessTable.projectAccess} = 'all'
        OR 'owner' = ANY(string_to_array(${workspaceUserTable.role}, ','))
        OR 'admin' = ANY(string_to_array(${userTable.role}, ','))
      )`,
    })
    .from(workspaceUserTable)
    .innerJoin(userTable, eq(workspaceUserTable.userId, userTable.id))
    .leftJoin(
      workspaceMemberAccessTable,
      and(
        eq(workspaceMemberAccessTable.workspaceId, workspaceId),
        eq(workspaceMemberAccessTable.userId, userTable.id),
      ),
    )
    .where(eq(workspaceUserTable.workspaceId, workspaceId))
    .orderBy(userTable.name);

  let allowed = new Set(
    members
      .filter(
        (member) =>
          !targets.createsNew ||
          member.unrestricted ||
          member.id === importerId,
      )
      .map((member) => member.id),
  );
  const projectIds = new Set(
    [...targets.bySource.values()].map((target) => target.id),
  );
  for (const projectId of projectIds) {
    allowed = await filterUsersWithProjectAccess(allowed, projectId);
  }

  return members
    .filter((member) => allowed.has(member.id))
    .map(({ id, name, email }) => ({ id, name, email }));
}
