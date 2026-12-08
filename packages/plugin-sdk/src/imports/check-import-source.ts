import { checkSettingsSchema } from "../settings/check-settings-schema.js";
import { isRecord } from "../settings/is-record.js";

const UNITS = ["project", "board", "team"];
const FIELD_TYPES = ["text", "secret"];
const CHOICE_TYPES = ["boolean", "select"];
const OPTIONAL_TEXT = ["description", "intro", "credentialHint"] as const;
/** The name appears in Kaneo's source list, buttons and error messages. */
export const MAX_IMPORT_SOURCE_NAME_LENGTH = 60;

function checkTypes(
  schema: Record<string, unknown>,
  noun: string,
  types: readonly string[],
): string[] {
  const allowed = types.map((type) => `"${type}"`).join(" or ");
  return Object.entries(schema).flatMap(([key, field]) =>
    isRecord(field) && !types.includes(field.type as string)
      ? [`${noun} "${key}" must be a ${allowed} field`]
      : [],
  );
}

function checkFields(fields: unknown): string[] {
  if (!isRecord(fields)) return ["fields must be an object"];
  return [
    ...checkTypes(fields, "Field", FIELD_TYPES),
    ...checkSettingsSchema(fields, "Field"),
  ];
}

function checkChoices(choices: unknown): string[] {
  if (choices === undefined) return [];
  if (!isRecord(choices)) return ["choices must be an object"];
  return [
    ...checkTypes(choices, "Choice", CHOICE_TYPES),
    ...checkSettingsSchema(choices, "Choice"),
  ];
}

function checkName(name: unknown): string[] {
  if (typeof name !== "string" || name.trim() === "") {
    return ["name must be non-empty text"];
  }
  return name.trim().length > MAX_IMPORT_SOURCE_NAME_LENGTH
    ? [`name must be at most ${MAX_IMPORT_SOURCE_NAME_LENGTH} characters`]
    : [];
}

export function checkImportSource(config: unknown): string[] {
  if (!isRecord(config)) return ["The import source must be an object"];
  const issues = checkName(config.name);
  for (const key of OPTIONAL_TEXT) {
    if (config[key] !== undefined && typeof config[key] !== "string") {
      issues.push(`${key} must be text`);
    }
  }
  if (config.unit !== undefined && !UNITS.includes(config.unit as string)) {
    issues.push(`unit must be one of: ${UNITS.join(", ")}`);
  }
  if (typeof config.connect !== "function") {
    issues.push("connect must be a function");
  }
  return [
    ...issues,
    ...checkFields(config.fields),
    ...checkChoices(config.choices),
  ];
}
