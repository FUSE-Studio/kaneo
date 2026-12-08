import { useTranslation } from "react-i18next";
import { ImportSourceRow } from "@/components/import/import-source-row";
import { useImportSources } from "@/components/import/use-import-sources";
import { SettingsSectionHeader } from "@/components/settings/settings-section-header";

type ImportSourcePickerProps = {
  workspaceId: string;
};

export function ImportSourcePicker({ workspaceId }: ImportSourcePickerProps) {
  const { t } = useTranslation();
  const { sources } = useImportSources(workspaceId);

  return (
    <section className="space-y-3">
      <SettingsSectionHeader
        title={t("settings:workspaceImport.sources.title")}
        description={t("settings:workspaceImport.sources.description")}
      />
      <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
        {sources.map((source) => (
          <ImportSourceRow key={source.id} source={source} />
        ))}
      </ul>
    </section>
  );
}
