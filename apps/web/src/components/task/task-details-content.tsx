import type { ReactNode } from "react";
import { ExternalLinksAccordion } from "@/components/external-links/external-links-accordion";
import { PluginTaskPanels } from "@/components/plugins/plugin-task-panels";
import useExternalLinks from "@/hooks/queries/external-link/use-external-links";
import useGetTask from "@/hooks/queries/task/use-get-task";
import useGetTaskRelations from "@/hooks/queries/task-relation/use-get-task-relations";
import { cn } from "@/lib/cn";
import type { ExternalLink } from "@/types/external-link";
import { TaskActivity } from "./task-activity";
import TaskDescription from "./task-description";
import TaskRelations from "./task-relations";
import { TaskParentLink } from "./task-parent-link";
import { findParentRelation } from "./task-relation-link";
import TaskSubtasks from "./task-subtasks";
import TaskTitle from "./task-title";
import { TaskTimeTracking } from "./task-time-tracking";

type TaskDetailsContentProps = {
  taskId: string | undefined;
  projectId: string;
  workspaceId: string;
  className?: string;
  variant?: "sheet" | "page";
  properties?: ReactNode;
};

export default function TaskDetailsContent({
  taskId,
  projectId,
  workspaceId,
  className,
  variant = "sheet",
  properties,
}: TaskDetailsContentProps) {
  const { data: task } = useGetTask(taskId ?? "");
  const { data: externalLinks = [], isLoading: isLoadingExternalLinks } =
    useExternalLinks(taskId ?? "");
  const { data: relations = [] } = useGetTaskRelations(taskId ?? "");

  const parentRelation = taskId
    ? findParentRelation(taskId, relations)
    : undefined;

  if (!taskId) return null;

  return (
    <div className={cn("flex flex-col", className)}>
      <div className="flex flex-col gap-2.5 pb-4">
        {parentRelation?.sourceTask && (
          <TaskParentLink
            taskId={taskId}
            workspaceId={workspaceId}
            relationId={parentRelation.id}
            parentTask={parentRelation.sourceTask}
          />
        )}
        <TaskTitle taskId={taskId} size={variant === "page" ? "lg" : "md"} />
      </div>

      {properties}

      <TaskDescription taskId={taskId} />

      <div className="mt-6 flex flex-col gap-6">
        {task && (
          <TaskSubtasks
            taskId={taskId}
            projectId={projectId}
            workspaceId={workspaceId}
            parentStatus={task.status}
          />
        )}
        <TaskRelations
          taskId={taskId}
          projectId={projectId}
          workspaceId={workspaceId}
        />
        <TaskTimeTracking key={taskId} taskId={taskId} />
        <ExternalLinksAccordion
          taskId={taskId}
          externalLinks={externalLinks as ExternalLink[]}
          isLoading={isLoadingExternalLinks}
        />
        <PluginTaskPanels
          taskId={taskId}
          projectId={projectId}
          workspaceId={workspaceId}
          taskWorkspaceId={task?.workspaceId}
        />
      </div>

      <TaskActivity
        taskId={taskId}
        projectId={projectId}
        className="mt-8 border-border border-t pt-6"
      />
    </div>
  );
}
