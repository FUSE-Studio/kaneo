import { HTTPException } from "hono/http-exception";
import type { PersonLink } from "../writer/find-person-link";
import type { AssignableMember } from "../writer/member-lookup";

export function assertLinkedMembers(
  links: readonly PersonLink[],
  candidates: readonly AssignableMember[],
): void {
  const ids = new Set(candidates.map((member) => member.id));
  if (links.some((link) => link.userId !== null && !ids.has(link.userId))) {
    throw new HTTPException(400, {
      message:
        "A matched member can't be added to this project. Go back and match people again.",
    });
  }
}
