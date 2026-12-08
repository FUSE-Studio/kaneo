import type { ImportedPerson } from "@kaneo/importers";

const MAX_PERSON_NAME_LENGTH = 120;

/** How an imported person is named when they are not matched to a member. */
export function importPersonName(
  person: ImportedPerson | undefined,
): string | null {
  const name = person?.name?.trim() || person?.email?.trim();
  return name ? name.slice(0, MAX_PERSON_NAME_LENGTH) : null;
}
