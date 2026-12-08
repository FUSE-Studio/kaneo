import type { ImportPerson } from "@/fetchers/import/list-import-people";

export type PersonPicks = Record<string, string | null>;

export type PersonLink = {
  key: string;
  name?: string;
  email?: string;
  userId: string | null;
};

/** Keeps the picks already made, and suggests a member for anyone new. */
export function mergePersonPicks(
  people: readonly ImportPerson[],
  current: PersonPicks,
): PersonPicks {
  return Object.fromEntries(
    people.map((person) => [
      person.key,
      person.key in current
        ? (current[person.key] ?? null)
        : person.suggestedUserId,
    ]),
  );
}

export function toPersonLinks(
  people: readonly ImportPerson[],
  picks: PersonPicks,
): PersonLink[] {
  return people.map((person) => ({
    key: person.key,
    ...(person.name ? { name: person.name } : {}),
    ...(person.email ? { email: person.email } : {}),
    userId: picks[person.key] ?? null,
  }));
}
