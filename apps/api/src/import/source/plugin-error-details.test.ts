import { describe, expect, it } from "vite-plus/test";
import { pluginErrorDetails } from "./plugin-error-details";

describe("pluginErrorDetails", () => {
  it("keeps the name and stack frames and redacts secrets from the message", () => {
    const error = new TypeError("token secret-123456 is not a function");
    const details = pluginErrorDetails(error, ["secret-123456"]);

    expect(details.name).toBe("TypeError");
    expect(details.message).toBe("token [redacted] is not a function");
    expect(details.stack.length).toBeGreaterThan(0);
    expect(details.stack.every((line) => line.startsWith("at "))).toBe(true);
    expect(details.stack.join("\n")).not.toContain("secret-123456");
  });

  it("describes a thrown value that isn't an Error by its type", () => {
    expect(pluginErrorDetails("oops", [])).toEqual({
      name: "string",
      message: null,
      stack: [],
    });
  });
});
