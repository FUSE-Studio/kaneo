import { PluginIconFallback } from "@/components/plugins/plugin-icon-fallback";
import type { SourceLogoProps } from "@/components/import/source-logos/source-logo-size";
import { cn } from "@/lib/cn";

export function PluginSourceLogo({ size }: SourceLogoProps) {
  return (
    <PluginIconFallback
      className={cn(
        "text-muted-foreground",
        size === "sm" ? "size-4" : "size-5",
      )}
    />
  );
}
