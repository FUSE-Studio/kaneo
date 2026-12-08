import { describe, expect, it } from "vite-plus/test";
import { planEmptyProjectColumns } from "./plan-empty-project-columns";

function planned(key: string, slug: string, position: number, isFinal = false) {
  return { key, name: slug, slug, position, isFinal };
}

const column = (
  id: string,
  slug: string,
  position: number,
  { hasRules = false, isFinal = false } = {},
) => ({
  id,
  slug,
  position,
  isFinal,
  hasRules,
});

describe("planEmptyProjectColumns", () => {
  it("takes the source's columns and order, reusing ones with the same slug", () => {
    const plan = planEmptyProjectColumns(
      [
        planned("back", "back-burner", 0),
        planned("todo", "to-do", 1),
        planned("doing", "in-progress", 2),
      ],
      [
        column("c-todo", "to-do", 0),
        column("c-doing", "in-progress", 1),
        column("c-review", "in-review", 2),
        column("c-done", "done", 3),
      ],
    );

    expect([...plan.matched]).toEqual([
      ["todo", { id: "c-todo", slug: "to-do", position: 1 }],
      ["doing", { id: "c-doing", slug: "in-progress", position: 2 }],
    ]);
    expect(plan.added).toEqual([planned("back", "back-burner", 0)]);
    expect(plan.updated).toEqual([
      { id: "c-todo", position: 1, isFinal: false },
      { id: "c-doing", position: 2, isFinal: false },
    ]);
    expect(plan.dropped).toEqual(["c-review", "c-done"]);
  });

  it("keeps unmatched columns with workflow rules after the source's", () => {
    const plan = planEmptyProjectColumns(
      [planned("a", "to-do", 0)],
      [
        column("c-done", "done", 0, { hasRules: true, isFinal: true }),
        column("c-todo", "to-do", 1),
      ],
    );

    expect(plan.dropped).toEqual([]);
    expect(plan.updated).toEqual([
      { id: "c-todo", position: 0, isFinal: false },
      { id: "c-done", position: 1, isFinal: true },
    ]);
  });

  it("gives a reused column the source's final setting", () => {
    const plan = planEmptyProjectColumns(
      [planned("shipped", "done", 0, true)],
      [column("c-done", "done", 0)],
    );

    expect(plan.updated).toEqual([
      { id: "c-done", position: 0, isFinal: true },
    ]);
  });
});
