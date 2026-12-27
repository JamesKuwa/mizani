/** Money is integer KES cents everywhere. */
export function kes(cents: number): string {
  return "KES " + Math.round(cents / 100).toLocaleString("en-KE");
}

/** Dates and times shown in Africa/Nairobi. */
export function nairobi(iso: string, withTime = true): string {
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: "Africa/Nairobi",
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" } : {}),
  }).format(new Date(iso));
}

/** Kenyan mobile numbers: 07xx, 01xx, +2547xx, 2547xx → 2547xxxxxxxx (or null). */
export function normalizeKePhone(input: string): string | null {
  const d = input.replace(/\D/g, "");
  if (/^0[17]\d{8}$/.test(d)) return "254" + d.slice(1);
  if (/^254[17]\d{8}$/.test(d)) return d;
  if (/^[17]\d{8}$/.test(d)) return "254" + d;
  return null;
}
