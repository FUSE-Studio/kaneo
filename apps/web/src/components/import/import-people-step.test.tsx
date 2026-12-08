import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { ImportPeopleStep } from "@/components/import/import-people-step";
import { IMPORT_SOURCES } from "@/components/import/import-source-definitions";
import {
  mergePersonPicks,
  type PersonPicks,
} from "@/components/import/to-person-links";
import type { ImportPerson } from "@/fetchers/import/list-import-people";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count === undefined ? key : `${key}:${options.count}`,
  }),
}));

afterEach(cleanup);

const people: ImportPerson[] = [
  {
    key: "a",
    name: "Anne Stevens",
    email: "anne@old.test",
    suggestedUserId: null,
  },
  { key: "b", name: "Ben", email: null, suggestedUserId: "u-ben" },
];

function Step({
  isStarting = false,
  onBack = vi.fn(),
  onStart = vi.fn(),
}: {
  isStarting?: boolean;
  onBack?: () => void;
  onStart?: (links: unknown) => void;
}) {
  const [picks, setPicks] = useState<PersonPicks>(() =>
    mergePersonPicks(people, {}),
  );
  return (
    <ImportPeopleStep
      source={IMPORT_SOURCES[0]}
      people={people}
      members={[{ id: "u-ben", name: "Ben", email: "ben@fuse.test" }]}
      picks={picks}
      onPicksChange={setPicks}
      projectCount={2}
      error={null}
      isStarting={isStarting}
      onBack={onBack}
      onStart={onStart}
    />
  );
}

describe("ImportPeopleStep", () => {
  it("starts from the suggested members and sends every person's link", () => {
    const onStart = vi.fn();
    render(<Step onStart={onStart} />);

    expect(screen.getByText("anne@old.test")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:workspaceImport.units.team.importButton:2",
      }),
    );

    expect(onStart).toHaveBeenCalledWith([
      { key: "a", name: "Anne Stevens", email: "anne@old.test", userId: null },
      { key: "b", name: "Ben", userId: "u-ben" },
    ]);
  });

  it("can't go back while the import is starting", () => {
    const onBack = vi.fn();
    render(<Step isStarting onBack={onBack} />);

    for (const button of screen.getAllByRole("button", {
      name: /settings:workspaceImport.people.back/,
    })) {
      expect(button).toBeDisabled();
    }
  });
});
