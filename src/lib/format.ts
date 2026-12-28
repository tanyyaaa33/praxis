export function formatWhen(iso: string | null): string {
  if (!iso) return "Not synced yet";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Not synced yet";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function sourceKindLabel(kind: string): string {
  if (kind === "google_sheet") return "Google Sheets";
  if (kind === "sample") return "Sample sheet";
  return "CSV";
}

export function originLabel(origin: string): string {
  if (origin === "claimed") return "Claimed";
  if (origin === "demonstrated") return "Demonstrated";
  return "Imported";
}

export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
