import type { ImportedPerson } from "@kaneo/importers";
import type { PersonLink } from "./find-person-link";
import type { AssignableMember } from "./member-lookup";
import { normalizePerson } from "./normalize-person";
import { createPersonResolver } from "./person-resolver";

// Kept here for the people step, which imported them from this module.

export type AssigneeMatcher = {
  match(person: ImportedPerson | undefined): string | null;
  warning(): string | null;
};

const LISTED_NAMES = 5;

function displayName(person: ImportedPerson) {
  return person.name?.trim() || person.email?.trim() || "someone";
}

function listNames(names: string[]) {
  const listed = names.slice(0, LISTED_NAMES).join(", ");
  const rest = names.length - LISTED_NAMES;
  return rest > 0 ? `${listed}, and ${rest} more` : listed;
}

export function unmatchedAssigneeWarning(
  taskCount: number,
  names: string[],
): string | null {
  if (taskCount === 0) return null;
  const tasks = taskCount === 1 ? "1 task was" : `${taskCount} tasks were`;
  const people =
    names.length === 1
      ? "someone who is not a member"
      : "people who are not members";
  const assign = taskCount === 1 ? "the task" : "the tasks";
  return `${tasks} assigned to ${people} of this workspace (${listNames(names)}). Invite them, then assign ${assign}.`;
}

export function createAssigneeMatcher(
  members: readonly AssignableMember[],
  links: readonly PersonLink[] = [],
): AssigneeMatcher {
  const resolve = createPersonResolver(members, links, true);
  let unmatchedTasks = 0;
  const unmatchedNames = new Map<string, string>();

  return {
    match(person) {
      if (
        !person ||
        (!normalizePerson(person.email) && !normalizePerson(person.name))
      ) {
        return null;
      }
      const { link, userId } = resolve(person);
      // Choosing "Don't link" leaves the task unassigned without a warning.
      if (link?.userId === null) return null;
      if (!userId) {
        unmatchedTasks++;
        const name = displayName(person);
        unmatchedNames.set(name.toLowerCase(), name);
      }
      return userId;
    },
    warning: () =>
      unmatchedAssigneeWarning(unmatchedTasks, [...unmatchedNames.values()]),
  };
}
