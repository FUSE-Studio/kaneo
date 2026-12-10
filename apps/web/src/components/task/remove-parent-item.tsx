import { Unlink } from "lucide-react";
import { ShortcutKeys } from "@/components/shortcuts/shortcut-keys";
import { CommandItem, CommandShortcut } from "@/components/ui/command";

type RemoveParentItemProps = {
  label: string;
  onSelect: () => void;
};

export function RemoveParentItem({ label, onSelect }: RemoveParentItemProps) {
  return (
    <CommandItem
      value={label}
      onClick={onSelect}
      className="flex items-center gap-3 py-2 text-muted-foreground"
    >
      <Unlink className="size-4 shrink-0" />
      <span className="flex-1 truncate text-sm">{label}</span>
      <CommandShortcut>
        <ShortcutKeys id="removeParent" tone="muted" />
      </CommandShortcut>
    </CommandItem>
  );
}
