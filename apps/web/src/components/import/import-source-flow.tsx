import { useState } from "react";
import { useTranslation } from "react-i18next";
import { buildConnection } from "@/components/import/build-connection";
import { buildPluginConnection } from "@/components/import/build-plugin-connection";
import {
  EMPTY_CONNECT_VALUES,
  type ImportConnectValues,
} from "@/components/import/connect-values";
import { ImportConnectStep } from "@/components/import/import-connect-step";
import { ImportPeopleStep } from "@/components/import/import-people-step";
import { ImportProjectPicker } from "@/components/import/import-project-picker";
import type { ImportProjectSelection } from "@/components/import/import-project-selection";
import type { ImportSourceDefinition } from "@/components/import/import-source-definitions";
import {
  mergePersonPicks,
  type PersonLink,
  type PersonPicks,
} from "@/components/import/to-person-links";
import { useFocusHeadingOnChange } from "@/components/import/use-focus-heading-on-change";
import { Spinner } from "@/components/ui/spinner";
import type { ListImportPeopleResponse } from "@/fetchers/import/list-import-people";
import type { ImportSourceProject } from "@/fetchers/import/list-import-source-projects";
import useListImportPeople from "@/hooks/mutations/import/use-list-import-people";
import useListImportSourceProjects from "@/hooks/mutations/import/use-list-import-source-projects";
import useStartImportRun from "@/hooks/mutations/import/use-start-import-run";
import useTrelloAuthorizeUrl from "@/hooks/queries/import/use-trello-authorize-url";

type ImportSourceFlowProps = {
  source: ImportSourceDefinition;
  workspaceId: string;
  workspaceName: string;
  onCancel: () => void;
  onStarted: (runId: string) => void;
};

export function ImportSourceFlow({
  source,
  workspaceId,
  workspaceName,
  onCancel,
  onStarted,
}: ImportSourceFlowProps) {
  const { t } = useTranslation();
  const [values, setValues] =
    useState<ImportConnectValues>(EMPTY_CONNECT_VALUES);
  const [projects, setProjects] = useState<ImportSourceProject[] | null>(null);
  const listProjects = useListImportSourceProjects();
  const startRun = useStartImportRun();
  const listPeople = useListImportPeople();
  const [lastSelection, setLastSelection] =
    useState<ImportProjectSelection | null>(null);
  const [found, setFound] = useState<{
    request: string;
    people: ListImportPeopleResponse;
  } | null>(null);
  const [matching, setMatching] = useState<ImportProjectSelection | null>(null);
  const [personPicks, setPersonPicks] = useState<PersonPicks>({});
  const isTrello = source.id === "trello";
  const trelloAuthorize = useTrelloAuthorizeUrl(workspaceId, isTrello);
  const trelloAuthorizeUrl = trelloAuthorize.data ?? null;
  const connection =
    source.kind === "plugin"
      ? buildPluginConnection(source, values.credentials)
      : buildConnection(source.id, values, {
          serverHasTrelloKey: trelloAuthorizeUrl !== null,
        });
  const isLoadingTrello = isTrello && trelloAuthorize.isLoading;
  const containerRef = useFocusHeadingOnChange<HTMLDivElement>(
    isLoadingTrello
      ? "loading"
      : matching
        ? "people"
        : projects
          ? "select"
          : "connect",
  );

  const updateValues = (patch: Partial<ImportConnectValues>) => {
    setValues((current) => ({ ...current, ...patch }));
    if (listProjects.isError) listProjects.reset();
  };

  const connect = () => {
    if (!connection || listProjects.isPending) return;
    listProjects.mutate(
      { workspaceId, connection },
      {
        onSuccess: (data) => {
          listProjects.reset();
          setProjects(data.projects);
        },
      },
    );
  };

  const changeKey = () => {
    if (startRun.isPending) return;
    startRun.reset();
    listPeople.reset();
    setLastSelection(null);
    setFound(null);
    setPersonPicks({});
    setProjects(null);
  };

  const backToProjects = () => {
    if (startRun.isPending) return;
    startRun.reset();
    setMatching(null);
  };

  const showPeople = (
    selection: ImportProjectSelection,
    people: ListImportPeopleResponse,
  ) => {
    if (people.people.length === 0) {
      run(selection, []);
      return;
    }
    setPersonPicks((current) => mergePersonPicks(people.people, current));
    setMatching(selection);
  };

  const run = (selection: ImportProjectSelection, people: PersonLink[]) => {
    if (!connection || startRun.isPending) return;
    startRun.mutate(
      { workspaceId, connection, ...selection, people },
      {
        onSuccess: ({ run }) => {
          setValues(EMPTY_CONNECT_VALUES);
          onStarted(run.id);
        },
      },
    );
  };

  const start = (selection: ImportProjectSelection) => {
    if (!connection || listPeople.isPending || startRun.isPending) return;
    listPeople.reset();
    startRun.reset();
    setLastSelection(selection);
    if (!selection.linkPeople) {
      run(selection, []);
      return;
    }
    const people = {
      projectIds: selection.projectIds,
      targets: selection.targets,
      choices: selection.choices,
    };
    const request = JSON.stringify(people);
    if (found?.request === request) {
      showPeople(selection, found.people);
      return;
    }
    listPeople.mutate(
      { workspaceId, connection, ...people },
      {
        onSuccess: (result) => {
          setFound({ request, people: result });
          showPeople(selection, result);
        },
      },
    );
  };

  return (
    <div ref={containerRef}>
      {isLoadingTrello ? (
        <div className="flex h-60 items-center justify-center">
          <Spinner />
        </div>
      ) : matching && found ? (
        <ImportPeopleStep
          source={source}
          people={found.people.people}
          members={found.people.members}
          picks={personPicks}
          onPicksChange={setPersonPicks}
          projectCount={matching.projectIds.length}
          error={startRun.error?.message ?? null}
          isStarting={startRun.isPending}
          onBack={backToProjects}
          onStart={(people) => run(matching, people)}
        />
      ) : projects ? (
        <ImportProjectPicker
          source={source}
          workspaceId={workspaceId}
          workspaceName={workspaceName}
          projects={projects}
          error={listPeople.error?.message ?? startRun.error?.message ?? null}
          isStarting={listPeople.isPending || startRun.isPending}
          progress={
            listPeople.isPending
              ? t("settings:workspaceImport.select.listingPeople")
              : null
          }
          initialSelection={lastSelection}
          onBack={changeKey}
          onStart={start}
        />
      ) : (
        <ImportConnectStep
          source={source}
          values={values}
          onChange={updateValues}
          trelloAuthorizeUrl={trelloAuthorizeUrl}
          error={listProjects.error?.message ?? null}
          canSubmit={connection !== null}
          isSubmitting={listProjects.isPending}
          onSubmit={connect}
          onCancel={onCancel}
        />
      )}
    </div>
  );
}
