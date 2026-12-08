const MIME_TYPE = /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/;

/** The bare MIME type of a Content-Type value, or a generic binary type. */
export function cleanContentType(value: string | null | undefined): string {
  const type = value?.split(";")[0]?.trim().toLowerCase() ?? "";
  return MIME_TYPE.test(type) ? type : "application/octet-stream";
}
