import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { hasWorkspacePermission } from "../../utils/require-workspace-permission";

/** Writing into an existing project adds columns, tasks and labels to it, so it needs what doing that by hand needs. */
export const TARGET_PERMISSIONS = {
  project: ["update"],
  task: ["create"],
  label: ["create"],
};

export async function assertTargetPermissions(
  c: Context,
  targets: Readonly<Record<string, string>>,
): Promise<void> {
  if (Object.keys(targets).length === 0) return;
  if (!(await hasWorkspacePermission(c, TARGET_PERMISSIONS))) {
    throw new HTTPException(403, {
      message:
        "Importing into an existing project needs the project:update, task:create and label:create permissions.",
    });
  }
}
