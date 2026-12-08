import type { ImportedPerson } from "@kaneo/importers";
import { createPersonLinkFinder, type PersonLink } from "./find-person-link";
import { type AssignableMember, createMemberLookup } from "./member-lookup";

export type ResolvedPerson = {
  /** The importer's link for this person, if they chose one. */
  link: PersonLink | undefined;
  userId: string | null;
};

/**
 * Resolves people to members: a link the importer chose wins, then the
 * automatic match. A link to someone who is no longer a member is ignored.
 */
export function createPersonResolver(
  members: readonly AssignableMember[],
  links: readonly PersonLink[],
  automatic: boolean,
): (person: ImportedPerson) => ResolvedPerson {
  const ids = new Set(members.map((member) => member.id));
  const findLink = createPersonLinkFinder(links);
  const findMember = createMemberLookup(members);
  return (person) => {
    const link = findLink(person);
    if (link) {
      return {
        link,
        userId: link.userId && ids.has(link.userId) ? link.userId : null,
      };
    }
    return { link, userId: automatic ? findMember(person) : null };
  };
}
