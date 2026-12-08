import { describe, expect, it } from "vite-plus/test";
import { assertLinkedMembers } from "./assert-linked-members";

const members = [{ id: "u1", name: "Ana", email: "ana@example.com" }];

describe("assertLinkedMembers", () => {
  it("accepts links to candidates and links to nobody", () => {
    expect(() =>
      assertLinkedMembers(
        [
          { key: "a", userId: "u1" },
          { key: "b", userId: null },
        ],
        members,
      ),
    ).not.toThrow();
  });

  it("refuses a link to someone who can't be added to the project", () => {
    expect(() =>
      assertLinkedMembers([{ key: "a", userId: "u2" }], members),
    ).toThrow("A matched member can't be added to this project.");
  });
});
