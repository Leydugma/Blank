export function formatDate(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isOverdue(value: string | null): boolean {
  if (!value) return false;
  return value < todayISO();
}

export function daysUntil(value: string | null): number | null {
  if (!value) return null;
  const d1 = new Date(todayISO());
  const d2 = new Date(value);
  return Math.round((d2.getTime() - d1.getTime()) / 86400000);
}
