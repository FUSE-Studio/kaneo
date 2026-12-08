import { checkSettingField } from "./check-setting-field.js";
import { isRecord } from "./is-record.js";

/** `noun` names a field in the messages, such as "Field" for an import source's connect form. */
export function checkSettingsSchema(
  schema: unknown,
  noun = "Setting",
): string[] {
  if (!isRecord(schema)) return [`${noun}s must be an object of fields`];
  return Object.entries(schema).flatMap(([key, field]) =>
    checkSettingField(key, field, noun),
  );
}
