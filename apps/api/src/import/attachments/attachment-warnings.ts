export type AttachmentProblems = {
  noStorage: number;
  tooLarge: number;
  failed: number;
  /** Downloaded, but this server's storage refused to save them. */
  notStored: number;
  maxBytes: number;
};

function formatLimit(bytes: number) {
  if (bytes >= 1024 * 1024) return `${Math.floor(bytes / (1024 * 1024))} MB`;
  if (bytes >= 1024) return `${Math.floor(bytes / 1024)} KB`;
  return `${bytes} bytes`;
}

function files(count: number) {
  return count === 1 ? "1 attachment" : `${count} attachments`;
}

export function attachmentWarnings({
  noStorage,
  tooLarge,
  failed,
  notStored,
  maxBytes,
}: AttachmentProblems): string[] {
  const warnings: string[] = [];
  if (noStorage > 0) {
    warnings.push(
      `${files(noStorage)} link to the original instead of being copied, because this Kaneo server has no file storage set up.`,
    );
  }
  if (tooLarge > 0) {
    warnings.push(
      `${files(tooLarge)} ${tooLarge === 1 ? "is" : "are"} larger than this server's ${formatLimit(maxBytes)} limit, so ${tooLarge === 1 ? "it links" : "they link"} to the original instead.`,
    );
  }
  if (failed > 0) {
    warnings.push(
      `${files(failed)} could not be downloaded, so ${failed === 1 ? "it links" : "they link"} to the original instead.`,
    );
  }
  if (notStored > 0) {
    warnings.push(
      `${files(notStored)} could not be saved to this server's file storage, so ${notStored === 1 ? "it links" : "they link"} to the original instead.`,
    );
  }
  return warnings;
}
