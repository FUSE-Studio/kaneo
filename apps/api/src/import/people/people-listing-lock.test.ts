import { describe, expect, it } from "vite-plus/test";
import { claimPeopleListing } from "./people-listing-lock";

describe("claimPeopleListing", () => {
  it("allows one listing per workspace until it is released", () => {
    const release = claimPeopleListing("ws-1");
    expect(release).toBeTypeOf("function");
    expect(claimPeopleListing("ws-1")).toBeNull();

    const other = claimPeopleListing("ws-2");
    expect(other).toBeTypeOf("function");
    other?.();

    release?.();
    const again = claimPeopleListing("ws-1");
    expect(again).toBeTypeOf("function");
    again?.();
  });
});
