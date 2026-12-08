import type { ImportChoices } from "@kaneo/plugin-sdk";
import { Link } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ImportChoiceRow } from "@/components/import/import-choice-row";
import type { ImportSourceId } from "@/components/import/import-source-definitions";
import { ImportSwitchRow } from "@/components/import/import-switch-row";
import type { ImportChoiceValues } from "@/components/import/initial-import-choices";
import { Button } from "@/components/ui/button";

type ImportOptionsCardProps = {
  sourceId: ImportSourceId;
  workspaceId: string;
  workspaceName: string;
  disabled?: boolean;
  includeComments: boolean;
  onIncludeCommentsChange: (includeComments: boolean) => void;
  linkPeople: boolean;
  onLinkPeopleChange: (linkPeople: boolean) => void;
  choices: ImportChoices;
  choiceValues: ImportChoiceValues;
  onChoiceChange: (key: string, value: string | boolean) => void;
};

export function ImportOptionsCard({
  sourceId,
  workspaceId,
  workspaceName,
  disabled,
  includeComments,
  onIncludeCommentsChange,
  linkPeople,
  onLinkPeopleChange,
  choices,
  choiceValues,
  onChoiceChange,
}: ImportOptionsCardProps) {
  const { t } = useTranslation();

  return (
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
      <ImportSwitchRow
        label={t("settings:workspaceImport.select.commentsLabel")}
        description={t("settings:workspaceImport.select.commentsDescription")}
        checked={includeComments}
        disabled={disabled}
        onCheckedChange={onIncludeCommentsChange}
      />
      <ImportSwitchRow
        label={t("settings:workspaceImport.select.linkPeopleLabel")}
        description={t("settings:workspaceImport.select.linkPeopleDescription")}
        checked={linkPeople}
        disabled={disabled}
        onCheckedChange={onLinkPeopleChange}
      />
      {Object.entries(choices).map(([key, choice]) => (
        <ImportChoiceRow
          key={key}
          choice={choice}
          value={choiceValues[key]}
          disabled={disabled}
          onChange={(value) => onChoiceChange(key, value)}
        />
      ))}
      <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Users
            aria-hidden="true"
            className="mt-px size-4 shrink-0 text-muted-foreground"
          />
          <p className="text-muted-foreground text-xs">
            {sourceId === "trello"
              ? t("settings:workspaceImport.select.membersNoteTrello", {
                  workspace: workspaceName,
                })
              : sourceId === "jira"
                ? t("settings:workspaceImport.select.membersNoteJira", {
                    workspace: workspaceName,
                  })
                : t("settings:workspaceImport.select.membersNote", {
                    workspace: workspaceName,
                  })}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="self-start sm:self-auto"
          render={
            <Link
              to="/dashboard/workspace/$workspaceId/members"
              params={{ workspaceId }}
              target="_blank"
              rel="noopener noreferrer"
            />
          }
        >
          {t("settings:workspaceImport.select.inviteMembers")}
          <span className="sr-only">
            {t("settings:workspaceImport.opensInNewTab")}
          </span>
        </Button>
      </div>
    </div>
  );
}
