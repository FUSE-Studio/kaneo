import type { ImportedPerson } from "@kaneo/importers";
import { normalizePerson } from "./normalize-person";

export type AssignableMember = { id: string; name: string; email: string };

/** Finds the member with the person's email, or, without an email, the only member with their name. */
export function createMemberLookup(
  members: readonly AssignableMember[],
): (person: ImportedPerson) => string | null {
  const byEmail = new Map<string, string>();
  const byName = new Map<string, string | null>();
  for (const member of members) {
    const email = normalizePerson(member.email);
    if (email) byEmail.set(email, member.id);
    const name = normalizePerson(member.name);
    if (name) byName.set(name, byName.has(name) ? null : member.id);
  }

  return (person) => {
    const email = normalizePerson(person.email);
    if (email) return byEmail.get(email) ?? null;
    const name = normalizePerson(person.name);
    return name ? (byName.get(name) ?? null) : null;
  };
}
