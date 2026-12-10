import { useTranslation } from "react-i18next";
import useDeleteTaskRelation from "@/hooks/mutations/task-relation/use-delete-task-relation";
import { toast } from "@/lib/toast";

export function useRemoveParent(taskId: string, onRemoved?: () => void) {
  const { t } = useTranslation();
  const deleteRelation = useDeleteTaskRelation(taskId);

  return async (relationId: string | undefined) => {
    if (!relationId || deleteRelation.isPending) return;
    try {
      await deleteRelation.mutateAsync(relationId);
      onRemoved?.();
    } catch {
      toast.error(t("tasks:subtasks.removeFromParentError"));
    }
  };
}
