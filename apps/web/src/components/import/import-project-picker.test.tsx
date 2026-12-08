import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { ImportProjectPicker } from "@/components/import/import-project-picker";
import {
  IMPORT_SOURCES,
  type ImportSourceDefinition,
  type PluginImportSourceDefinition,
} from "@/components/import/import-source-definitions";
import { PluginSourceLogo } from "@/components/import/source-logos/plugin-source-logo";

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count === undefined ? key : `${key}:${options.count}`,
  }),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    target,
    rel,
    className,
  }: {
    children?: ReactNode;
    to: string;
    target?: string;
    rel?: string;
    className?: string;
  }) => (
    <a href={to} target={target} rel={rel} className={className}>
      {children}
    </a>
  ),
}));

vi.mock("@/hooks/queries/project/use-get-projects", () => ({
  default: () => ({ data: [{ id: "web", name: "Website" }] }),
}));

afterEach(cleanup);

const projects = [
  { id: "eng", name: "Engineering", detail: "ENG · 412 issues" },
  { id: "des", name: "Design" },
];

const pluginSource: PluginImportSourceDefinition = {
  kind: "plugin",
  id: "plugin:acme",
  pluginId: "acme",
  name: "Acme",
  Logo: PluginSourceLogo,
  description: null,
  intro: null,
  unit: "project",
  fields: {},
  choices: {
    archived: { type: "boolean", label: "Archived tasks" },
    completed: {
      type: "select",
      label: "Completed tasks",
      options: [
        { value: "all", label: "All" },
        { value: "skip", label: "Skip" },
      ],
      default: "skip",
    },
  },
};

function renderPicker(
  onStart = vi.fn(),
  source: ImportSourceDefinition = IMPORT_SOURCES[0],
) {
  render(
    <ImportProjectPicker
      source={source}
      workspaceId="ws1"
      workspaceName="Acme"
      projects={projects}
      error={null}
      isStarting={false}
      onBack={vi.fn()}
      onStart={onStart}
    />,
  );
  return onStart;
}

const importButton = (count: number) =>
  screen.getByRole("button", {
    name: `settings:workspaceImport.units.team.importButton:${count}`,
  });

describe("ImportProjectPicker", () => {
  it("starts with nothing picked and the import button disabled", () => {
    renderPicker();

    expect(importButton(0)).toBeDisabled();
    expect(screen.getByText("ENG · 412 issues")).toBeInTheDocument();
  });

  it("imports the picked teams with comments by default", () => {
    const onStart = renderPicker();

    fireEvent.click(screen.getByText("Engineering"));
    fireEvent.click(importButton(1));

    expect(onStart).toHaveBeenCalledWith({
      projectIds: ["eng"],
      includeComments: true,
      linkPeople: true,
      choices: {},
      targets: {},
    });
  });

  it("selects and clears every team", () => {
    const onStart = renderPicker();

    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:workspaceImport.select.selectAll",
      }),
    );
    fireEvent.click(
      screen.getByRole("switch", {
        name: "settings:workspaceImport.select.commentsLabel",
      }),
    );
    fireEvent.click(importButton(2));
    expect(onStart).toHaveBeenCalledWith({
      projectIds: ["eng", "des"],
      includeComments: false,
      linkPeople: true,
      choices: {},
      targets: {},
    });

    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:workspaceImport.select.clear",
      }),
    );
    expect(importButton(0)).toBeDisabled();
  });

  it("sends a plugin source's choices with their defaults", () => {
    const onStart = renderPicker(vi.fn(), pluginSource);

    fireEvent.click(screen.getByText("Engineering"));
    fireEvent.click(screen.getByRole("switch", { name: "Archived tasks" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:workspaceImport.units.project.importButton:1",
      }),
    );

    expect(onStart).toHaveBeenCalledWith({
      projectIds: ["eng"],
      includeComments: true,
      linkPeople: true,
      choices: { archived: true, completed: "skip" },
      targets: {},
    });
  });

  it("offers an import target only for picked projects", () => {
    renderPicker();
    const targetSelects = () =>
      screen.queryAllByRole("combobox", {
        name: "settings:workspaceImport.select.targetFor",
      });

    expect(targetSelects()).toHaveLength(0);
    fireEvent.click(screen.getByText("Engineering"));
    expect(targetSelects()).toHaveLength(1);
  });

  it("links to the members page in a new tab", () => {
    renderPicker();

    const invite = screen.getByRole("link", {
      name: /settings:workspaceImport\.select\.inviteMembers/,
    });
    expect(invite).toHaveAttribute(
      "href",
      "/dashboard/workspace/$workspaceId/members",
    );
    expect(invite).toHaveAttribute("target", "_blank");
  });
});
