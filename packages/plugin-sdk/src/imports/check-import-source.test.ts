import { describe, expect, it } from "vite-plus/test";
import { checkImportSource } from "./check-import-source.js";

const valid = {
  name: "Asana",
  description: "Projects and tasks",
  unit: "project",
  fields: { apiKey: { type: "secret", label: "Token", required: true } },
  connect: () => ({
    listProjects: async () => [],
    readProject: async () => ({}),
  }),
};

describe("checkImportSource", () => {
  it("accepts a source with text and secret fields", () => {
    expect(checkImportSource(valid)).toEqual([]);
  });

  it("needs a name, a connect function and a fields object", () => {
    expect(
      checkImportSource({ ...valid, name: " ", connect: "no", fields: [] }),
    ).toEqual([
      "name must be non-empty text",
      "connect must be a function",
      "fields must be an object",
    ]);
  });

  it("accepts a source with no fields, for sources that need no sign-in", () => {
    expect(checkImportSource({ ...valid, fields: {} })).toEqual([]);
  });

  it("limits the name's length", () => {
    expect(checkImportSource({ ...valid, name: "A".repeat(61) })).toEqual([
      "name must be at most 60 characters",
    ]);
  });

  it("names fields and choices in their own messages", () => {
    expect(
      checkImportSource({
        ...valid,
        fields: { token: { type: "secret" } },
        choices: { done: { type: "boolean" } },
      }),
    ).toEqual(['Field "token" needs a label', 'Choice "done" needs a label']);
  });

  it("refuses field types a connect form cannot show", () => {
    expect(
      checkImportSource({
        ...valid,
        fields: { cloud: { type: "boolean", label: "Cloud" } },
      }),
    ).toEqual(['Field "cloud" must be a "text" or "secret" field']);
  });

  it("accepts boolean and select choices and refuses other types", () => {
    expect(
      checkImportSource({
        ...valid,
        choices: {
          archived: { type: "boolean", label: "Archived tasks" },
          completed: {
            type: "select",
            label: "Completed tasks",
            options: [{ value: "skip", label: "Skip" }],
            default: "skip",
          },
        },
      }),
    ).toEqual([]);
    expect(
      checkImportSource({
        ...valid,
        choices: { note: { type: "text", label: "Note" } },
      }),
    ).toEqual(['Choice "note" must be a "boolean" or "select" field']);
  });

  it("checks the unit and optional text", () => {
    expect(checkImportSource({ ...valid, unit: "folder", intro: 3 })).toEqual([
      "intro must be text",
      "unit must be one of: project, board, team",
    ]);
  });
});
