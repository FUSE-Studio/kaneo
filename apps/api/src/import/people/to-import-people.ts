import type { SourcePerson } from "@kaneo/importers";
import { MAX_IMPORT_PEOPLE } from "./max-import-people";
import {
  createMemberLookup,
  type AssignableMember,
} from "../writer/member-lookup";

export type ImportPersonSuggestion = {
  key: string;
  name: string | null;
  email: string | null;
  suggestedUserId: string | null;
};

export function toImportPeople(
  people: readonly SourcePerson[],
  members: readonly AssignableMember[],
): ImportPersonSuggestion[] {
  const find = createMemberLookup(members);
  const byKey = new Map<string, ImportPersonSuggestion>();
  for (const person of people) {
    if (!person.key || byKey.has(person.key)) continue;
    const name = person.name?.trim() || null;
    const email = person.email?.trim() || null;
    if (!name && !email) continue;
    byKey.set(person.key, {
      key: person.key,
      name,
      email,
      suggestedUserId: find(person),
    });
  }
  return [...byKey.values()]
    .sort((a, b) =>
      (a.name ?? a.email ?? "").localeCompare(b.name ?? b.email ?? ""),
    )
    .slice(0, MAX_IMPORT_PEOPLE);
}
