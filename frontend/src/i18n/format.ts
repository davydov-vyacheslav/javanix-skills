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
