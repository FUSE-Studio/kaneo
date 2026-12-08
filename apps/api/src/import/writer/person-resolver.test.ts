import { describe, expect, it } from "vite-plus/test";
import { createPersonResolver } from "./person-resolver";

const members = [
  { id: "u-ana", name: "Ana Lima", email: "ana@example.com" },
  { id: "u-bo", name: "Bo", email: "bo@example.com" },
];

describe("createPersonResolver", () => {
  it("matches automatically only when asked to", () => {
    const links = [{ key: "k", userId: "u-bo" }];
    const on = createPersonResolver(members, links, true);
    const off = createPersonResolver(members, links, false);

    expect(on({ email: "ana@example.com" }).userId).toBe("u-ana");
    expect(off({ email: "ana@example.com" }).userId).toBeNull();
    expect(off({ key: "k" }).userId).toBe("u-bo");
  });

  it("ignores a link to someone who is no longer a member", () => {
    const link = { key: "gone", userId: "u-left" };
    const resolve = createPersonResolver(members, [link], true);
    expect(resolve({ key: "gone" })).toEqual({ link, userId: null });
  });
});
