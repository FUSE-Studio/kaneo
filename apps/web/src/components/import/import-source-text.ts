import type { TFunction } from "i18next";
import type { ImportSourceDefinition } from "@/components/import/import-source-definitions";

export type ImportSourceText = {
  pickerName: string;
  description: string;
  intro: string;
};

// Built-in sources are translated; a plugin's source brings its own text.
export function importSourceText(
  source: ImportSourceDefinition,
  t: TFunction,
): ImportSourceText {
  if (source.kind === "plugin") {
    return {
      pickerName: source.name,
      description: source.description ?? "",
      intro: source.intro ?? "",
    };
  }
  return {
    pickerName: source.pickerNameKey ? t(source.pickerNameKey) : source.name,
    description: t(source.descriptionKey),
    intro: t(source.introKey),
  };
}
