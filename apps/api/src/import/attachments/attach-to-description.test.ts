import { describe, expect, it } from "vite-plus/test";
import { attachToDescription } from "./attach-to-description";

describe("attachToDescription", () => {
  it("replaces inline images and lists the other attachments", () => {
    expect(
      attachToDescription("See ![](https://asana.test/img?id=1) here.", [
        {
          kind: "image",
          name: "chart.png",
          url: "/api/asset/a1",
          mimeType: "image/png",
          size: 10,
          replaces: "https://asana.test/img?id=1",
        },
        {
          kind: "file",
          name: 'Plan "v2".pdf',
          url: "/api/asset/a2",
          mimeType: "application/pdf",
          size: 2048,
        },
        { kind: "link", name: "Brief [draft]", url: "https://drive.test/doc" },
        { kind: "link", name: "Lost file", url: null },
      ]),
    ).toBe(
      [
        "See ![](/api/asset/a1) here.",
        "",
        "**Attachments**",
        "",
        '<kaneo-attachment url="/api/asset/a2" filename="Plan &quot;v2&quot;.pdf" mime-type="application/pdf" size="2048" />',
        "",
        "- [Brief \\[draft\\]](<https://drive.test/doc>)",
        "",
        "- Lost file",
      ].join("\n"),
    );
  });

  it("leaves the description alone without attachments", () => {
    expect(attachToDescription("Text", [])).toBe("Text");
    expect(
      attachToDescription("", [
        {
          kind: "image",
          name: "a",
          url: "/api/asset/x",
          mimeType: "image/png",
          size: 1,
        },
      ]),
    ).toBe("**Attachments**\n\n![a](/api/asset/x)");
  });

  it("writes URLs literally and replaces only the whole token", () => {
    expect(
      attachToDescription(
        "A ![](https://asana.test/img?id=1) B ![](https://asana.test/img?id=12)",
        [
          {
            kind: "link",
            name: "a",
            url: "https://cdn.test/$&/file",
            replaces: "https://asana.test/img?id=1",
          },
        ],
      ),
    ).toBe(
      "A ![](https://cdn.test/$&/file) B ![](https://asana.test/img?id=12)",
    );
  });

  it("keeps a listed link from breaking out of its Markdown", () => {
    expect(
      attachToDescription("", [
        { kind: "link", name: "x", url: "https://drive.test/a>b c" },
        { kind: "link", name: "y", url: "javascript:alert(1)" },
      ]),
    ).toBe("**Attachments**\n\n- [x](<https://drive.test/a%3Eb%20c>)\n\n- y");
  });
});
