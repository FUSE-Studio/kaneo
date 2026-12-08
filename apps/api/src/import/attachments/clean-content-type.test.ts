import { describe, expect, it } from "vite-plus/test";
import { cleanContentType } from "./clean-content-type";

describe("cleanContentType", () => {
  it("keeps the bare type, lowercased", () => {
    expect(cleanContentType("Image/PNG; charset=binary")).toBe("image/png");
  });

  it("falls back to a binary type for anything else", () => {
    expect(cleanContentType("not a type")).toBe("application/octet-stream");
    expect(cleanContentType(null)).toBe("application/octet-stream");
  });
});
