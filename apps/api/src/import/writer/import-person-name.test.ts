import { describe, expect, it } from "vite-plus/test";
import { importPersonName } from "./import-person-name";

describe("importPersonName", () => {
  it("uses the name, then the email", () => {
    expect(importPersonName({ name: " Ana ", email: "a@x.test" })).toBe("Ana");
    expect(importPersonName({ name: " ", email: " a@x.test " })).toBe(
      "a@x.test",
    );
    expect(importPersonName({})).toBeNull();
    expect(importPersonName(undefined)).toBeNull();
  });

  it("keeps names within the stored length", () => {
    expect(importPersonName({ name: "a".repeat(200) })).toHaveLength(120);
  });
});
