import { describe, expect, it } from "vite-plus/test";
import { safeLinkUrl } from "./safe-link-url";

describe("safeLinkUrl", () => {
  it("keeps http(s) URLs, encoding characters that would end a link", () => {
    expect(safeLinkUrl("https://drive.test/a b>c")).toBe(
      "https://drive.test/a%20b%3Ec",
    );
  });

  it("drops other schemes and anything that is not a URL", () => {
    expect(safeLinkUrl("javascript:alert(1)")).toBeNull();
    expect(safeLinkUrl("not a url")).toBeNull();
    expect(safeLinkUrl(null)).toBeNull();
  });
});
