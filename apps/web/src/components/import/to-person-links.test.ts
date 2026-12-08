import { describe, expect, it } from "vite-plus/test";
import { mergePersonPicks, toPersonLinks } from "./to-person-links";

const people = [
  { key: "a", name: "Anne", email: "anne@x.test", suggestedUserId: "u1" },
  { key: "b", name: null, email: "b@x.test", suggestedUserId: null },
];

describe("person picks", () => {
  it("start from the suggestions and become links", () => {
    const picks = mergePersonPicks(people, {});
    expect(picks).toEqual({ a: "u1", b: null });

    expect(toPersonLinks(people, { ...picks, b: "u2" })).toEqual([
      { key: "a", name: "Anne", email: "anne@x.test", userId: "u1" },
      { key: "b", email: "b@x.test", userId: "u2" },
    ]);
  });

  it("keep picks already made, including a choice not to link", () => {
    expect(
      mergePersonPicks(
        [
          ...people,
          { key: "c", name: "Cy", email: null, suggestedUserId: "u3" },
        ],
        { a: null, b: "u2", gone: "u9" },
      ),
    ).toEqual({ a: null, b: "u2", c: "u3" });
  });
});
