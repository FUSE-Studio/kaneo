import { safeLinkUrl } from "./safe-link-url";

export type PlacedAttachment =
  | {
      kind: "image" | "file";
      name: string;
      url: string;
      mimeType: string;
      size: number;
      replaces?: string;
    }
  | { kind: "link"; name: string; url: string | null; replaces?: string };

function escapeAttribute(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeLinkText(value: string) {
  return value.replace(/[[\]\\]/g, "\\$&");
}

function listed(attachment: PlacedAttachment): string {
  const name = escapeLinkText(attachment.name);
  switch (attachment.kind) {
    case "image":
      return `![${name}](${attachment.url})`;
    case "file":
      return `<kaneo-attachment url="${escapeAttribute(attachment.url)}" filename="${escapeAttribute(attachment.name)}" mime-type="${escapeAttribute(attachment.mimeType)}" size="${attachment.size}" />`;
    case "link": {
      const url = safeLinkUrl(attachment.url);
      return url ? `- [${name}](<${url}>)` : `- ${name}`;
    }
  }
}

function replacementUrl(attachment: PlacedAttachment): string | null {
  return attachment.kind === "link"
    ? safeLinkUrl(attachment.url)
    : attachment.url;
}

// The whole token only: a longer URL that starts with it is a different file.
function tokenPattern(token: string): RegExp {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`${escaped}(?![\\w\\-.~%/?#&=+])`, "g");
}

/**
 * Puts a task's attachments in its description: a file that replaces text
 * already there, such as an inline image's URL, takes its place, and the rest
 * are listed at the end under "Attachments".
 */
export function attachToDescription(
  description: string,
  attachments: readonly PlacedAttachment[],
): string {
  let text = description;
  const rest: PlacedAttachment[] = [];
  for (const attachment of attachments) {
    const pattern = attachment.replaces && tokenPattern(attachment.replaces);
    if (pattern && pattern.test(text)) {
      const url = replacementUrl(attachment);
      // A function, so "$" in a URL is written as is.
      if (url) text = text.replace(pattern, () => url);
    } else {
      rest.push(attachment);
    }
  }
  if (rest.length === 0) return text;
  const section = `**Attachments**\n\n${rest.map(listed).join("\n\n")}`;
  return text.trim() ? `${text.trimEnd()}\n\n${section}` : section;
}
