import type { QueryClient } from "@tanstack/react-query";
import type { ProjectWithTasks } from "@/types/project";

/** Refresh only cached boards that contain one of the relation's tasks. */
export function invalidateRelationTaskProject(
  queryClient: QueryClient,
  ...taskIds: string[]
) {
  const ids = new Set(taskIds);
  return queryClient.invalidateQueries({
    queryKey: ["tasks"],
    predicate: ({ state }) => {
      const project = state.data as ProjectWithTasks | undefined;
      return Boolean(
        project?.columns.some((column) =>
          column.tasks.some((task) => ids.has(task.id)),
        ) ||
        project?.plannedTasks?.some((task) => ids.has(task.id)) ||
        project?.archivedTasks?.some((task) => ids.has(task.id)),
      );
    },
  });
}
