import type { ImportedPerson, ImportedProject } from "@kaneo/importers";
import { createId } from "@paralleldrive/cuid2";
import { eq, sql } from "drizzle-orm";
import type db from "../../database";
import { projectTable } from "../../database/schema";
import claimTaskNumbers from "../../task/controllers/claim-task-numbers";
import { keepStagedAttachments } from "../attachments/release-staged-attachments";
import type { StagedAttachments } from "../attachments/staged-attachments";
import type { ImportCounts } from "../import-run-project";
import { assignImportTaskNumbers } from "./assign-import-task-numbers";
import { loadAssignableMembers } from "./load-assignable-members";
import { loadTaskPositions } from "./load-task-positions";
import type { PersonLink } from "./find-person-link";
import { createAssigneeMatcher } from "./match-assignees";
import { mergeImportColumns } from "./merge-import-columns";
import { createPersonResolver } from "./person-resolver";
import { planImportColumns } from "./plan-import-columns";
import { planImportRelations } from "./plan-import-relations";
import { planImportTasks } from "./plan-import-tasks";
import { writeImportColumns } from "./write-import-columns";
import { writeImportAssets } from "./write-import-assets";
import { writeImportComments } from "./write-import-comments";
import { writeImportLabels } from "./write-import-labels";
import { writeImportRelations } from "./write-import-relations";
import { writeImportTasks } from "./write-import-tasks";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export type ProjectContentInput = {
  projectId: string;
  workspaceId: string;
  userId: string;
  source: string;
  project: ImportedProject;
  includeComments: boolean;
  /** True when importing into a project that already has its own board and tasks. */
  existing: boolean;
  /** Credit creators and comment authors who match a member to that member. */
  linkPeople: boolean;
  people: readonly PersonLink[];
  /** IDs chosen ahead for the tasks, by index, so their files could be stored first. */
  taskIds: readonly string[];
  attachments: StagedAttachments;
};

async function numberTasks(
  tx: Transaction,
  projectId: string,
  tasks: ImportedProject["tasks"],
  existing: boolean,
): Promise<number[]> {
  if (existing) {
    // The source's numbers would collide with the project's own tasks.
    if (tasks.length === 0) return [];
    const first = await claimTaskNumbers(projectId, tasks.length, tx);
    return tasks.map((_, index) => first + index);
  }
  const { numbers, lastNumber } = assignImportTaskNumbers(tasks);
  if (lastNumber > 0) {
    await tx
      .update(projectTable)
      .set({
        lastTaskNumber: sql`GREATEST(${projectTable.lastTaskNumber}, ${lastNumber})`,
      })
      .where(eq(projectTable.id, projectId));
  }
  return numbers;
}

export async function writeProjectContent(
  tx: Transaction,
  {
    projectId,
    workspaceId,
    userId,
    source,
    project,
    includeComments,
    existing,
    linkPeople,
    people,
    taskIds,
    attachments,
  }: ProjectContentInput,
): Promise<{ counts: ImportCounts; warnings: string[] }> {
  const now = new Date();
  const description = project.description?.trim();
  if (description && !existing) {
    await tx
      .update(projectTable)
      .set({ description })
      .where(eq(projectTable.id, projectId));
  }

  const columnPlan = planImportColumns(project.columns);
  const board = existing
    ? await mergeImportColumns(tx, projectId, columnPlan)
    : await writeImportColumns(tx, projectId, columnPlan);
  const members = await loadAssignableMembers(tx, workspaceId, projectId);
  const assignees = createAssigneeMatcher(members, people);
  const resolvePerson = createPersonResolver(members, people, linkPeople);
  const resolveAuthor = (person: ImportedPerson) =>
    resolvePerson(person).userId;

  const numbers = await numberTasks(tx, projectId, project.tasks, existing);
  const tasks = planImportTasks({
    tasks: project.tasks,
    columns: board.byKey,
    fallbackColumn: board.fallback,
    numbers,
    now,
    newId: (index) => taskIds[index] ?? createId(),
    assign: assignees.match,
    resolveAuthor,
    startPositions: existing
      ? await loadTaskPositions(tx, projectId)
      : undefined,
  });
  await writeImportTasks(tx, {
    projectId,
    importedBy: userId,
    source,
    tasks,
  });

  await writeImportAssets(tx, {
    workspaceId,
    projectId,
    createdBy: userId,
    assets: attachments.assets,
  });
  await keepStagedAttachments(tx, attachments);

  const labels = await writeImportLabels(
    tx,
    workspaceId,
    project.labels,
    tasks,
  );

  const comments = includeComments
    ? await writeImportComments(tx, {
        tasks,
        importedBy: userId,
        source,
        now,
        resolveAuthor,
      })
    : 0;

  const relations = await writeImportRelations(
    tx,
    planImportRelations(
      project.relations,
      new Map(tasks.map((task) => [task.key, task.id])),
    ),
  );

  const unmatched = assignees.warning();
  return {
    counts: {
      columns: board.count,
      tasks: tasks.length,
      labels,
      comments,
      assignees: tasks.filter((task) => task.userId).length,
      relations,
      attachments: attachments.assets.length,
    },
    warnings: [
      ...project.warnings,
      ...attachments.warnings,
      ...columnPlan.warnings,
      ...(unmatched ? [unmatched] : []),
    ],
  };
}
