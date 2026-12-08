import type { ImportChoice } from "@kaneo/plugin-sdk";
import { useId } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

type ImportChoiceRowProps = {
  choice: ImportChoice;
  value: string | boolean | undefined;
  onChange: (value: string | boolean) => void;
  disabled?: boolean;
};

export function ImportChoiceRow({
  choice,
  value,
  onChange,
  disabled,
}: ImportChoiceRowProps) {
  const id = useId();
  const labelId = `${id}-label`;
  const descriptionId = `${id}-description`;

  return (
    <div className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0 space-y-0.5">
        <p id={labelId} className="font-medium text-sm">
          {choice.label}
        </p>
        {choice.description ? (
          <p id={descriptionId} className="text-muted-foreground text-xs">
            {choice.description}
          </p>
        ) : null}
      </div>
      {choice.type === "boolean" ? (
        <Switch
          checked={value === true}
          disabled={disabled}
          onCheckedChange={onChange}
          aria-labelledby={labelId}
          aria-describedby={choice.description ? descriptionId : undefined}
        />
      ) : (
        <Select
          items={choice.options}
          value={typeof value === "string" ? value : null}
          disabled={disabled}
          onValueChange={(next) => {
            if (typeof next === "string") onChange(next);
          }}
        >
          <SelectTrigger
            className="w-full shrink-0 sm:w-56"
            aria-labelledby={labelId}
            aria-describedby={choice.description ? descriptionId : undefined}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {choice.options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
