import { CircleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ImportPersonRow } from "@/components/import/import-person-row";
import type { ImportSourceDefinition } from "@/components/import/import-source-definitions";
import { ImportStepLayout } from "@/components/import/import-step-layout";
import { IMPORT_UNIT_COPY } from "@/components/import/import-unit-copy";
import {
  type PersonLink,
  type PersonPicks,
  toPersonLinks,
} from "@/components/import/to-person-links";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type {
  ImportMember,
  ImportPerson,
} from "@/fetchers/import/list-import-people";

type ImportPeopleStepProps = {
  source: ImportSourceDefinition;
  people: ImportPerson[];
  members: ImportMember[];
  picks: PersonPicks;
  onPicksChange: (picks: PersonPicks) => void;
  projectCount: number;
  error: string | null;
  isStarting: boolean;
  onBack: () => void;
  onStart: (links: PersonLink[]) => void;
};

export function ImportPeopleStep({
  source,
  people,
  members,
  picks,
  onPicksChange,
  projectCount,
  error,
  isStarting,
  onBack,
  onStart,
}: ImportPeopleStepProps) {
  const { t } = useTranslation();
  const backLabel = t("settings:workspaceImport.people.back");

  return (
    <ImportStepLayout
      source={source}
      backLabel={backLabel}
      onBack={onBack}
      backDisabled={isStarting}
      current={2}
      title={t("settings:workspaceImport.people.title")}
      description={t("settings:workspaceImport.people.description", {
        source: source.name,
      })}
    >
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onStart(toPersonLinks(people, picks));
        }}
      >
        <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {people.map((person) => (
            <ImportPersonRow
              key={person.key}
              person={person}
              members={members}
              userId={picks[person.key] ?? null}
              onChange={(userId) =>
                onPicksChange({ ...picks, [person.key]: userId })
              }
            />
          ))}
        </div>
        <p className="text-muted-foreground text-xs">
          {t("settings:workspaceImport.people.note")}
        </p>
        {error ? (
          <Alert variant="error">
            <CircleAlert aria-hidden="true" />
            <AlertDescription className="text-foreground">
              {error}
            </AlertDescription>
          </Alert>
        ) : null}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={isStarting}
            onClick={onBack}
          >
            {backLabel}
          </Button>
          <Button type="submit" size="sm" loading={isStarting}>
            {t(IMPORT_UNIT_COPY[source.unit].importButton, {
              count: projectCount,
            })}
          </Button>
        </div>
      </form>
    </ImportStepLayout>
  );
}
