import { useTranslation } from "react-i18next";
import type { ImportTargetProject } from "@/components/import/import-target-project";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ImportTargetSelectProps = {
  sourceName: string;
  projects: readonly ImportTargetProject[];
  value: string | null;
  onChange: (projectId: string | null) => void;
  disabled?: boolean;
};

export function ImportTargetSelect({
  sourceName,
  projects,
  value,
  onChange,
  disabled,
}: ImportTargetSelectProps) {
  const { t } = useTranslation();
  const items = [
    { value: null, label: t("settings:workspaceImport.select.targetNew") },
    ...projects.map((project) => ({ value: project.id, label: project.name })),
  ];

  return (
    <Select
      items={items}
      value={value}
      disabled={disabled}
      onValueChange={(next) => onChange(typeof next === "string" ? next : null)}
    >
      <SelectTrigger
        className="w-full shrink-0 sm:w-56"
        aria-label={t("settings:workspaceImport.select.targetFor", {
          name: sourceName,
        })}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value ?? "new"} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
