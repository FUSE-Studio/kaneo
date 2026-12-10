import { useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import useGetProject from "@/hooks/queries/project/use-get-project";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { useRemoveParent } from "./use-remove-parent";

type TaskParentLinkProps = {
  taskId: string;
  workspaceId: string;
  relationId: string;
  parentTask: {
    id: string;
    title: string;
    number: number | null;
    projectId: string;
  };
};

export function TaskParentLink({
  taskId,
  workspaceId,
  relationId,
  parentTask,
}: TaskParentLinkProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: parentProject } = useGetProject({
    id: parentTask.projectId,
    workspaceId,
  });
  const removeParent = useRemoveParent(taskId);
  const { canUpdateTasks } = useWorkspacePermission();
  const removeLabel = t("tasks:detail.removeParent");

  return (
    <div className="flex min-w-0 items-center gap-1">
      <button
        type="button"
        className="flex w-fit min-w-0 items-center gap-1.5 rounded-sm text-muted-foreground text-xs outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
        onClick={() =>
          navigate({
            to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
            params: {
              workspaceId,
              projectId: parentTask.projectId,
              taskId: parentTask.id,
            },
          })
        }
      >
        <ArrowUpRight className="size-3 shrink-0" />
        <span className="shrink-0">{t("tasks:detail.subtaskOf")}</span>
        {parentProject?.slug && parentTask.number != null && (
          <span className="shrink-0 font-mono">
            {parentProject.slug}-{parentTask.number}
          </span>
        )}
        <span className="truncate font-medium text-foreground/80">
          {parentTask.title}
        </span>
      </button>
      {canUpdateTasks() && (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={removeLabel}
                onClick={() => removeParent(relationId)}
                className="size-5 shrink-0 text-muted-foreground hover:text-foreground sm:size-5"
              />
            }
          >
            <X className="size-3" />
          </TooltipTrigger>
          <TooltipContent>
            <span className="flex items-center gap-2">
              {removeLabel}
              <ShortcutKeys id="removeParent" tone="tooltip" />
            </span>
          </TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
