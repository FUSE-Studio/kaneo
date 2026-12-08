import { describe, expect, it } from "vite-plus/test";
import { initialImportChoices } from "./initial-import-choices";

describe("initialImportChoices", () => {
  it("uses each choice's default, or off and the first option", () => {
    expect(
      initialImportChoices({
        archived: { type: "boolean", label: "Archived" },
        followers: { type: "boolean", label: "Followers", default: true },
        completed: {
          type: "select",
          label: "Completed",
          options: [
            { value: "all", label: "All" },
            { value: "skip", label: "Skip" },
          ],
          default: "skip",
        },
        order: {
          type: "select",
          label: "Order",
          options: [{ value: "rank", label: "Rank" }],
        },
      }),
    ).toEqual({
      archived: false,
      followers: true,
      completed: "skip",
      order: "rank",
    });
  });
});
