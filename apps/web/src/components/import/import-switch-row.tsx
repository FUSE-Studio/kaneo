import { useId } from "react";
import { Switch } from "@/components/ui/switch";

type ImportSwitchRowProps = {
  label: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
};

export function ImportSwitchRow({
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
}: ImportSwitchRowProps) {
  const id = useId();

  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5">
      <div className="min-w-0 space-y-0.5">
        <p id={`${id}-label`} className="font-medium text-sm">
          {label}
        </p>
        <p id={`${id}-description`} className="text-muted-foreground text-xs">
          {description}
        </p>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-description`}
      />
    </div>
  );
}
