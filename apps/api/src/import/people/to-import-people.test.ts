import { describe, expect, it } from "vite-plus/test";
import { toImportPeople } from "./to-import-people";

const members = [
  { id: "u-anne", name: "Anne Stevens", email: "anne@fuse.test" },
  { id: "u-ben", name: "Ben", email: "ben@fuse.test" },
];

describe("toImportPeople", () => {
  it("suggests the member with the same email, or the only one with the name", () => {
    expect(
      toImportPeople(
        [
          { key: "3", name: "Zed", email: "zed@else.test" },
          { key: "1", name: "Anne Stevens", email: "ANNE@fuse.test" },
          { key: "2", name: "Ben" },
          { key: "1", name: "Duplicate" },
          { key: "4" },
        ],
        members,
      ),
    ).toEqual([
      {
        key: "1",
        name: "Anne Stevens",
        email: "ANNE@fuse.test",
        suggestedUserId: "u-anne",
      },
      { key: "2", name: "Ben", email: null, suggestedUserId: "u-ben" },
      { key: "3", name: "Zed", email: "zed@else.test", suggestedUserId: null },
    ]);
  });
});
