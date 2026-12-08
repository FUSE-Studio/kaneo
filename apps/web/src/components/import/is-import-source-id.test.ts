import { describe, expect, it } from "vite-plus/test";
import { isImportSourceId } from "@/components/import/is-import-source-id";

describe("isImportSourceId", () => {
  it("accepts built-in sources and well-formed plugin sources", () => {
    expect(isImportSourceId("jira")).toBe(true);
    expect(isImportSourceId("plugin:asana")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isImportSourceId("asana")).toBe(false);
    expect(isImportSourceId("plugin:")).toBe(false);
    expect(isImportSourceId("plugin:Asana")).toBe(false);
    expect(isImportSourceId(42)).toBe(false);
  });
});
