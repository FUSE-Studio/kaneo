import { describe, expect, it } from "vite-plus/test";
import { planColumnMerge } from "./plan-column-merge";

function planned(key: string, slug: string, position: number) {
  return { key, name: slug, slug, position, isFinal: false };
}

describe("planColumnMerge", () => {
  it("reuses columns with the same slug and adds the rest after the last one", () => {
    const merge = planColumnMerge(
      [
        planned("a", "to-do", 0),
        planned("b", "review", 1),
        planned("c", "done", 2),
      ],
      [
        { id: "todo", slug: "to-do", position: 0 },
        { id: "done", slug: "done", position: 4 },
      ],
    );

    expect([...merge.matched]).toEqual([
      ["a", { id: "todo", slug: "to-do", position: 0 }],
      ["c", { id: "done", slug: "done", position: 4 }],
    ]);
    expect(merge.added).toEqual([{ ...planned("b", "review", 5) }]);
  });

  it("starts at position 0 in a project without columns", () => {
    expect(planColumnMerge([planned("a", "x", 3)], []).added).toEqual([
      planned("a", "x", 0),
    ]);
  });
});
