import { useMemo } from "react";
import {
  IMPORT_SOURCES,
  type ImportSourceDefinition,
} from "@/components/import/import-source-definitions";
import { toPluginImportSources } from "@/components/import/plugin-import-sources";
import { useGetPlugins } from "@/hooks/queries/plugin/use-get-plugins";

export function useImportSources(workspaceId: string): {
  sources: ImportSourceDefinition[];
  isPending: boolean;
} {
  const { data, isPending } = useGetPlugins(workspaceId);
  const plugins = data?.plugins;
  const sources = useMemo(
    () => [...IMPORT_SOURCES, ...toPluginImportSources(plugins ?? [])],
    [plugins],
  );
  return { sources, isPending };
}
