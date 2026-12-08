import { useId } from "react";
import { useTranslation } from "react-i18next";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  ImportMember,
  ImportPerson,
} from "@/fetchers/import/list-import-people";

type ImportPersonRowProps = {
  person: ImportPerson;
  members: readonly ImportMember[];
  userId: string | null;
  onChange: (userId: string | null) => void;
};

export function ImportPersonRow({
  person,
  members,
  userId,
  onChange,
}: ImportPersonRowProps) {
  const { t } = useTranslation();
  const id = useId();
  const items = [
    { value: null, label: t("settings:workspaceImport.people.dontLink") },
    ...members.map((member) => ({
      value: member.id,
      label: `${member.name} (${member.email})`,
    })),
  ];

  return (
    <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div id={id} className="min-w-0">
        <p className="truncate font-medium text-sm">
          {person.name ?? person.email}
        </p>
        {person.name && person.email ? (
          <p className="truncate text-muted-foreground text-xs">
            {person.email}
          </p>
        ) : null}
      </div>
      <Select
        items={items}
        value={userId}
        onValueChange={(next) =>
          onChange(typeof next === "string" ? next : null)
        }
      >
        <SelectTrigger className="w-full shrink-0 sm:w-72" aria-labelledby={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value ?? "none"} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
