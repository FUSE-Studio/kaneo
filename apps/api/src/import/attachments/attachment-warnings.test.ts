import { describe, expect, it } from "vite-plus/test";
import { attachmentWarnings } from "./attachment-warnings";

describe("attachmentWarnings", () => {
  it("explains each kind of attachment that links to the original", () => {
    expect(
      attachmentWarnings({
        noStorage: 0,
        tooLarge: 1,
        failed: 2,
        notStored: 1,
        maxBytes: 10 * 1024 * 1024,
      }),
    ).toEqual([
      "1 attachment is larger than this server's 10 MB limit, so it links to the original instead.",
      "2 attachments could not be downloaded, so they link to the original instead.",
      "1 attachment could not be saved to this server's file storage, so it links to the original instead.",
    ]);
    expect(
      attachmentWarnings({
        noStorage: 3,
        tooLarge: 0,
        failed: 0,
        notStored: 0,
        maxBytes: 1,
      }),
    ).toEqual([
      "3 attachments link to the original instead of being copied, because this Kaneo server has no file storage set up.",
    ]);
  });
});
