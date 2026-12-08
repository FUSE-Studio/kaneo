export function normalizePerson(value: string | null | undefined): string {
  return value?.normalize("NFKC").trim().toLowerCase() ?? "";
}
