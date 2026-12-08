import { describe, expect, it } from "vite-plus/test";
import { createPersonLinkFinder } from "./find-person-link";

const links = [
  { key: "a1", name: "Anne Stevens", email: "anne@old.test", userId: "u1" },
  { name: "Ben", email: "ben@x.test", userId: null },
  { name: "Ben", email: "ben@x.test", userId: "u-later" },
];

describe("createPersonLinkFinder", () => {
  it("matches on the source key first", () => {
    const find = createPersonLinkFinder(links);
    expect(find({ key: "a1", name: "Someone" })?.userId).toBe("u1");
  });

  it("falls back to email, then name, ignoring case", () => {
    const find = createPersonLinkFinder(links);
    expect(find({ key: "b9", email: "BEN@x.test" })).toBe(links[1]);
    expect(find({ name: " anne stevens " })).toBe(links[0]);
    expect(find({ name: "Cleo" })).toBeUndefined();
    expect(createPersonLinkFinder([])({ key: "a1" })).toBeUndefined();
  });
});
