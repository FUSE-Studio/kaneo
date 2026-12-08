import type { ImportChoices } from "@kaneo/plugin-sdk";

export type ImportChoiceValues = Record<string, string | boolean>;

export function initialImportChoices(
  choices: ImportChoices,
): ImportChoiceValues {
  const values: ImportChoiceValues = {};
  for (const [key, choice] of Object.entries(choices)) {
    if (choice.type === "boolean") {
      values[key] = choice.default ?? false;
      continue;
    }
    const first = choice.default ?? choice.options[0]?.value;
    if (first !== undefined) values[key] = first;
  }
  return values;
}
