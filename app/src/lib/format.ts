/**
 * Money is integer cents everywhere (KES cents, USD cents), as in the database.
 * Dates are calendar days in Africa/Nairobi (UTC+3 all year, no DST).
 */
const EAT_OFFSET_MS = 3 * 3600_000;

export function kes(cents: number) {
  return 'KSh ' + Math.round(cents / 100).toLocaleString('en-KE');
}
export function usd(cents: number) {
  const v = cents / 100;
  return 'US$' + (Number.isInteger(v) ? v.toLocaleString('en-US') : v.toFixed(2));
}
/** USD cents → KES cents at a rate of 1 USD = rate KES. */
export function usdToKesCents(usdCents: number, rate: number) {
  return Math.round(usdCents * rate);
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Today's date in Nairobi as YYYY-MM-DD, whatever the phone's timezone. */
export function nairobiToday(now = Date.now()) {
  return new Date(now + EAT_OFFSET_MS).toISOString().slice(0, 10);
}
/** Add n days to a YYYY-MM-DD string. */
export function addDaysStr(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Parse YYYY-MM-DD as a calendar day (UTC-anchored, no drift). */
export function parseDay(s: string) {
  return new Date(`${s}T00:00:00Z`);
}
export function fmtDay(s: string) {
  const d = parseDay(s);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
export function fmtLong(s: string) {
  const d = parseDay(s);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
/** Days from today (Nairobi) to a visit date; negative when past. */
export function daysUntil(day: string) {
  return Math.round((parseDay(day).getTime() - parseDay(nairobiToday()).getTime()) / 86400_000);
}

export function driveLabel(minutes: number | null | undefined) {
  if (!minutes) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m} min drive` : m === 0 ? `${h}h drive` : `${h}h ${m}m drive`;
}

/** Next Thursday 12:00 Nairobi time (the Weekend Drop) as a UTC instant. */
export function nextDropAt(now = Date.now()) {
  const eat = new Date(now + EAT_OFFSET_MS);
  const d = new Date(Date.UTC(eat.getUTCFullYear(), eat.getUTCMonth(), eat.getUTCDate(), 12));
  while (d.getUTCDay() !== 4 || d.getTime() <= eat.getTime()) d.setUTCDate(d.getUTCDate() + 1);
  return d.getTime() - EAT_OFFSET_MS;
}

export function countdownParts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/** Kenyan mobile number → 2547XXXXXXXX / 2541XXXXXXXX, or null. Mirrors normalizeKePhone in the Edge Functions. */
export function normalizeKePhone(input: string): string | null {
  const d = input.replace(/[^\d]/g, '');
  let n = d;
  if (n.startsWith('0') && n.length === 10) n = '254' + n.slice(1);
  else if ((n.startsWith('7') || n.startsWith('1')) && n.length === 9) n = '254' + n;
  return /^254(7|1)\d{8}$/.test(n) ? n : null;
}

export function initials(name?: string | null) {
  if (!name) return '?';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

export function titleCase(s: string) {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
