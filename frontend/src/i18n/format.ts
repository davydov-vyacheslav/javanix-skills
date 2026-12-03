import type { Locale } from './index'

/** Date and time in the effective locale (and optionally a zone); the one place that formats dates. */
export function formatDateTime(value: string | Date, locale: Locale, timeZone?: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone }).format(
    typeof value === 'string' ? new Date(value) : value,
  )
}

/** Titles sort with the collator of the effective locale. */
export function compareText(a: string, b: string, locale: Locale): number {
  return new Intl.Collator(locale).compare(a, b)
}

/** A calendar date (`YYYY-MM-DD`, no zone) as "5 Jun", with the year when it is not in the year of `today`. */
export function formatDay(value: string, locale: Locale, today: string): string {
  const year = value.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric'
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year, timeZone: 'UTC' }).format(
    new Date(value),
  )
}

/** Today's calendar date in a zone (the user's timezone), `YYYY-MM-DD`. */
export function todayIn(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date())
}
