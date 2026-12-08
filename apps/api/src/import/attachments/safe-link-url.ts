/**
 * A source's URL made safe to write into Markdown: only http(s), with the
 * characters that would end a link percent-encoded. Anything else is null.
 */
export function safeLinkUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const { protocol } = new URL(url);
    if (protocol !== "http:" && protocol !== "https:") return null;
  } catch {
    return null;
  }
  return url.replace(/[<>\s]/g, (character) => encodeURIComponent(character));
}
