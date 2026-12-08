import type { ImportedPerson } from "@kaneo/importers";
import { normalizePerson } from "./normalize-person";

/** A choice from the match-people step: a source person and the member they are, or null for nobody. */
export type PersonLink = {
  key?: string;
  name?: string;
  email?: string;
  userId: string | null;
};

function index(
  links: readonly PersonLink[],
  value: (link: PersonLink) => string,
): Map<string, PersonLink> {
  const map = new Map<string, PersonLink>();
  for (const link of links) {
    const found = value(link);
    // The first link for a value wins.
    if (found && !map.has(found)) map.set(found, link);
  }
  return map;
}

/**
 * Finds a person's link. Sources that know their people's IDs match on them;
 * the others fall back to email, then name. Built once per import, since it
 * runs for every task and comment.
 */
export function createPersonLinkFinder(
  links: readonly PersonLink[],
): (person: ImportedPerson) => PersonLink | undefined {
  if (links.length === 0) return () => undefined;
  const byKey = index(links, (link) => link.key ?? "");
  const byEmail = index(links, (link) => normalizePerson(link.email));
  const byName = index(links, (link) => normalizePerson(link.name));

  return (person) => {
    const byPersonKey = person.key ? byKey.get(person.key) : undefined;
    if (byPersonKey) return byPersonKey;
    const email = normalizePerson(person.email);
    const byPersonEmail = email ? byEmail.get(email) : undefined;
    if (byPersonEmail) return byPersonEmail;
    const name = normalizePerson(person.name);
    return name ? byName.get(name) : undefined;
  };
}
