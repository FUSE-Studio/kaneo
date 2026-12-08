import { CircleAlert } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ImportSourceDefinition } from "@/components/import/import-source-definitions";
import { ImportOptionsCard } from "@/components/import/import-options-card";
import { ImportProjectOption } from "@/components/import/import-project-option";
import type { ImportProjectSelection } from "@/components/import/import-project-selection";
import { ImportStepLayout } from "@/components/import/import-step-layout";
import { initialImportChoices } from "@/components/import/initial-import-choices";
import { IMPORT_UNIT_COPY } from "@/components/import/import-unit-copy";
import { SettingsSectionHeader } from "@/components/settings/settings-section-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CheckboxGroup } from "@/components/ui/checkbox-group";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import type { ImportSourceProject } from "@/fetchers/import/list-import-source-projects";

const MAX_IMPORT_PROJECTS = 50;

type ImportProjectPickerProps = {
  source: ImportSourceDefinition;
  workspaceId: string;
  workspaceName: string;
  projects: ImportSourceProject[];
  error: string | null;
  isStarting: boolean;
  progress?: string | null;
  initialSelection?: ImportProjectSelection | null;
  onBack: () => void;
  onStart: (selection: ImportProjectSelection) => void;
};

export function ImportProjectPicker({
  source,
  workspaceId,
  workspaceName,
  projects,
  error,
  isStarting,
  progress,
  initialSelection,
  onBack,
  onStart,
}: ImportProjectPickerProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string[]>(
    initialSelection?.projectIds ?? [],
  );
  const [includeComments, setIncludeComments] = useState(
    initialSelection?.includeComments ?? true,
  );
  const [linkPeople, setLinkPeople] = useState(
    initialSelection?.linkPeople ?? true,
  );
  const [targets, setTargets] = useState<Record<string, string>>(
    initialSelection?.targets ?? {},
  );
  const { data: workspaceProjects } = useGetProjects({ workspaceId });
  const targetProjects = (workspaceProjects ?? []).map(({ id, name }) => ({
    id,
    name,
  }));
  const setTarget = (sourceId: string, projectId: string | null) =>
    setTargets(({ [sourceId]: _previous, ...rest }) =>
      projectId ? { ...rest, [sourceId]: projectId } : rest,
    );
  const sourceChoices = source.kind === "plugin" ? source.choices : {};
  const [choices, setChoices] = useState(
    () => initialSelection?.choices ?? initialImportChoices(sourceChoices),
  );
  const copy = IMPORT_UNIT_COPY[source.unit];
  const sectionTitle = t(copy.section);
  const found = t(copy.found, {
    count: projects.length,
    workspace: workspaceName,
  });
  const allSelected =
    projects.length > 0 && selected.length === projects.length;
  const overLimit = selected.length > MAX_IMPORT_PROJECTS;

  const toggleAll = () =>
    setSelected(allSelected ? [] : projects.map((project) => project.id));

  return (
    <ImportStepLayout
      source={source}
      backLabel={t("settings:workspaceImport.back.changeKey")}
      onBack={onBack}
      current={2}
      title={t("settings:workspaceImport.connect.title", {
        source: source.name,
      })}
      description={t(copy.pick)}
    >
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (isStarting || selected.length === 0 || overLimit) return;
          onStart({
            projectIds: selected,
            includeComments,
            linkPeople,
            choices,
            targets: Object.fromEntries(
              Object.entries(targets).filter(([sourceId]) =>
                selected.includes(sourceId),
              ),
            ),
          });
        }}
      >
        <SettingsSectionHeader
          title={sectionTitle}
          description={
            projects.length > 0
              ? `${found} ${t("settings:workspaceImport.select.targetHint")}`
              : found
          }
          action={
            projects.length > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                disabled={isStarting}
                onClick={toggleAll}
              >
                {allSelected
                  ? t("settings:workspaceImport.select.clear")
                  : t("settings:workspaceImport.select.selectAll")}
              </Button>
            ) : null
          }
        />
        {projects.length === 0 ? (
          <div className="rounded-xl border border-border bg-card px-4 py-8 text-center text-muted-foreground text-sm">
            {t(copy.empty)}
          </div>
        ) : (
          <>
            <CheckboxGroup
              aria-label={sectionTitle}
              value={selected}
              onValueChange={setSelected}
              disabled={isStarting}
              className="items-stretch gap-0 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card"
            >
              {projects.map((project) => (
                <ImportProjectOption
                  key={project.id}
                  project={project}
                  selected={selected.includes(project.id)}
                  targets={targetProjects}
                  target={targets[project.id] ?? null}
                  disabled={isStarting}
                  onTargetChange={(projectId) =>
                    setTarget(project.id, projectId)
                  }
                />
              ))}
            </CheckboxGroup>
            <ImportOptionsCard
              sourceId={source.id}
              workspaceId={workspaceId}
              workspaceName={workspaceName}
              disabled={isStarting}
              includeComments={includeComments}
              onIncludeCommentsChange={setIncludeComments}
              linkPeople={linkPeople}
              onLinkPeopleChange={setLinkPeople}
              choices={sourceChoices}
              choiceValues={choices}
              onChoiceChange={(key, value) =>
                setChoices((current) => ({ ...current, [key]: value }))
              }
            />
          </>
        )}
        {progress ? (
          <p role="status" className="text-muted-foreground text-xs">
            {progress}
          </p>
        ) : null}
        {error ? (
          <Alert variant="error">
            <CircleAlert aria-hidden="true" />
            <AlertDescription className="text-foreground">
              {error}
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {overLimit ? (
            <p className="me-auto text-destructive-foreground text-xs">
              {t(copy.limit, { max: MAX_IMPORT_PROJECTS })}
            </p>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            disabled={isStarting}
            onClick={onBack}
          >
            {t("settings:workspaceImport.select.back")}
          </Button>
          {projects.length > 0 ? (
            <Button
              type="submit"
              size="sm"
              loading={isStarting}
              disabled={selected.length === 0 || overLimit}
            >
              {t(copy.importButton, { count: selected.length })}
            </Button>
          ) : null}
        </div>
      </form>
    </ImportStepLayout>
  );
}
