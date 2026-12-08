import type db from "../../database";
import { activityTable, taskTable } from "../../database/schema";
import { chunk } from "./chunk";
import type { PlannedImportTask } from "./plan-import-tasks";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function writeImportTasks(
  tx: Transaction,
  {
    projectId,
    importedBy,
    source,
    tasks,
  }: {
    projectId: string;
    importedBy: string;
    source: string;
    tasks: readonly PlannedImportTask[];
  },
) {
  for (const batch of chunk(tasks)) {
    await tx.insert(taskTable).values(
      batch.map((task) => ({
        id: task.id,
        projectId,
        number: task.number,
        title: task.title,
        description: task.description,
        status: task.status,
        columnId: task.columnId,
        position: task.position,
        priority: task.priority,
        startDate: task.startDate,
        dueDate: task.dueDate,
        createdAt: task.createdAt,
        userId: task.userId,
      })),
    );

    await tx.insert(activityTable).values(
      batch.map((task) => ({
        taskId: task.id,
        type: "created",
        // A creator who is not matched to a member is named, like an imported
        // comment's author, on a row that belongs to the importer.
        userId: task.creatorId ?? importedBy,
        externalUserName: task.creatorName,
        externalSource: task.creatorName ? source : null,
        content: null,
        // Who imported it, even when the row is credited to a matched member.
        eventData: { importedBy },
        createdAt: task.createdAt,
      })),
    );
  }
}
