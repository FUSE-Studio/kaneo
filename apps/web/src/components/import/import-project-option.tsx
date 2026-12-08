import type { ImportTargetProject } from "@/components/import/import-target-project";
import { ImportTargetSelect } from "@/components/import/import-target-select";
import { Checkbox } from "@/components/ui/checkbox";
import type { ImportSourceProject } from "@/fetchers/import/list-import-source-projects";

type ImportProjectOptionProps = {
  project: ImportSourceProject;
  selected: boolean;
  targets: readonly ImportTargetProject[];
  target: string | null;
  onTargetChange: (projectId: string | null) => void;
  disabled?: boolean;
};

export function ImportProjectOption({
  project,
  selected,
  targets,
  target,
  onTargetChange,
  disabled,
}: ImportProjectOptionProps) {
  return (
    <div className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-accent/40 sm:flex-row sm:items-center sm:gap-3">
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
        <Checkbox value={project.id} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-sm">
            {project.name}
          </span>
          {project.detail ? (
            <span className="block truncate text-muted-foreground text-xs">
              {project.detail}
            </span>
          ) : null}
        </span>
      </label>
      {selected ? (
        <div className="ps-7 sm:ps-0">
          <ImportTargetSelect
            sourceName={project.name}
            projects={targets}
            value={target}
            onChange={onTargetChange}
            disabled={disabled}
          />
        </div>
      ) : null}
    </div>
  );
}
