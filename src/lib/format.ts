// The es-CO formats of EXPERIENCE.md → Voice and Tone (ADD-§2.7), and their en-US twins for the English interface
// (decision log Impl-2 #67). Plain Intl, with two corrections where ICU disagrees with the spec:
//   - ICU writes "29 de sept de 2026"; the spec writes "29 sep 2026". Dates are built from parts with
//     the spec's month abbreviations ("Sep 29, 2026" in English).
//   - Intl's COP currency puts a space after "$"; the spec writes "$45.000" ("$45,000" in English). Money is built
//     by hand.
// Every time is Bogotá time (UTC−5, no daylight saving), whatever the device's zone and the interface language:
// the prices, the orders and the deadlines all live in Colombia.
import { uiLanguage } from '../i18n/language';

const BOGOTA = 'America/Bogota';
const NBSP = '\u00A0';
const MINUS = '\u2212';

const numbers = (tag: string) => ({
  integer: new Intl.NumberFormat(tag, { maximumFractionDigits: 0 }),
  one: new Intl.NumberFormat(tag, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  two: new Intl.NumberFormat(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  four: new Intl.NumberFormat(tag, { minimumFractionDigits: 4, maximumFractionDigits: 4 }),
  relative: new Intl.RelativeTimeFormat(tag, { numeric: 'auto' }),
});
const LOCALE = {
  es: { ...numbers('es-CO'), months: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], trmAsOf: 'TRM al' },
  en: { ...numbers('en-US'), months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], trmAsOf: 'FX rate as of' },
} as const;
const L = () => LOCALE[uiLanguage()];

const PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: BOGOTA,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hourCycle: 'h23',
});

type Instant = string | number | Date;

function bogota(instant: Instant) {
  const parts = Object.fromEntries(PARTS.formatToParts(new Date(instant)).map((p) => [p.type, p.value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour), minute: Number(parts.minute) };
}

/** "$45.000"; negative "−$2.200" (U+2212). Pass `suffix` where USD is also on screen or in outgoing text: "$45.000 COP". */
export function cop(amount: number, { suffix = false }: { suffix?: boolean } = {}): string {
  const text = `${amount < 0 ? MINUS : ''}$${L().integer.format(Math.abs(Math.round(amount)))}`;
  return suffix ? `${text}${NBSP}COP` : text;
}

/** "US$12,34 · TRM al 29 sep 2026". */
export function usd(amount: number, trmDate: Instant): string {
  return `${usdAmount(amount)} · ${L().trmAsOf} ${dia(trmDate)}`;
}

/** "€7,70": a euro amount as Cardmarket quotes it. */
export function eur(amount: number): string {
  return `${amount < 0 ? MINUS : ''}€${L().two.format(Math.abs(amount))}`;
}

/** "US$8,09": a dollar amount without the TRM note that `usd` adds. */
export function usdAmount(amount: number): string {
  return `${amount < 0 ? MINUS : ''}US$${L().two.format(Math.abs(amount))}`;
}

/** A conversion rate: four decimals for USD per EUR, "1,0512"; two for COP per USD, "3.912,45". */
export function rate(value: number, decimals: 2 | 4 = 4): string {
  return (decimals === 4 ? L().four : L().two).format(value);
}

/** "+12,50 %", "−3,20 %", "0,00 %". `value` is a percentage (12.5 means 12,5 %). */
export function percent(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  const sign = rounded > 0 ? '+' : rounded < 0 ? MINUS : '';
  return `${sign}${L().two.format(Math.abs(rounded))}${NBSP}%`;
}

/** "4,9 km". */
export function distance(km: number): string {
  return `${L().one.format(km)}${NBSP}km`;
}

/** "6 oct 2026"; in English "Oct 6, 2026". */
export function dia(instant: Instant): string {
  const { year, month, day } = bogota(instant);
  const name = L().months[month - 1];
  return uiLanguage() === 'en' ? `${name} ${day}, ${year}` : `${day} ${name} ${year}`;
}

/** "6 oct"; in English "Oct 6": a day on a chart axis, where the year is the axis's. */
export function diaCorto(instant: Instant): string {
  const { month, day } = bogota(instant);
  const name = L().months[month - 1];
  return uiLanguage() === 'en' ? `${name} ${day}` : `${day} ${name}`;
}

/** "oct 2026"; in English "Oct 2026" (QA 2026-12, CAT-02: the English axis lost the month). */
export function mes(instant: Instant): string {
  const { year, month } = bogota(instant);
  return `${L().months[month - 1]} ${year}`;
}

/** "9:40 a. m.", "3:00 p. m."; in English "9:40 AM", "3:00 PM". */
export function hora(instant: Instant): string {
  const { hour, minute } = bogota(instant);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const clock = `${h12}:${String(minute).padStart(2, '0')}`;
  if (uiLanguage() === 'en') return `${clock}${NBSP}${hour < 12 ? 'AM' : 'PM'}`;
  return `${clock}${NBSP}${hour < 12 ? 'a.' : 'p.'}${NBSP}m.`;
}

/** "29 sep 2026, 3:00 p. m."; in English "Sep 29, 2026, 3:00 PM". */
export function fecha(instant: Instant): string {
  return `${dia(instant)}, ${hora(instant)}`;
}

/** "hace 2 horas", for lists only; the absolute `fecha` goes in the element's accessible name and title. */
export function relative(instant: Instant, now: Instant = Date.now()): string {
  const seconds = Math.round((new Date(instant).getTime() - new Date(now).getTime()) / 1000);
  const abs = Math.abs(seconds);
  const r = L().relative;
  if (abs < 60) return r.format(0, 'second');
  if (abs < 3600) return r.format(Math.round(seconds / 60), 'minute');
  if (abs < 86_400) return r.format(Math.round(seconds / 3600), 'hour');
  if (abs < 30 * 86_400) return r.format(Math.round(seconds / 86_400), 'day');
  if (abs < 365 * 86_400) return r.format(Math.round(seconds / (30 * 86_400)), 'month');
  return r.format(Math.round(seconds / (365 * 86_400)), 'year');
}
