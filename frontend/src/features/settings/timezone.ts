const EXPLICIT_UTC_KEY = 'skilltree.timezone.explicitUtc'

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
}

/** IANA zones for the select; always contains UTC and the stored zone. */
export function timeZoneOptions(stored: string): string[] {
  const zones = new Set(Intl.supportedValuesOf('timeZone'))
  zones.add('UTC')
  zones.add(stored)
  return [...zones].sort((a, b) => (a === 'UTC' ? -1 : b === 'UTC' ? 1 : a.localeCompare(b)))
}

// Per-device memory of an explicit "UTC" choice, so auto-detection does not undo it. Storage may be unavailable.
export function isExplicitUtc(): boolean {
  try {
    return localStorage.getItem(EXPLICIT_UTC_KEY) === '1'
  } catch {
    return false
  }
}

export function setExplicitUtc(value: boolean): void {
  try {
    if (value) localStorage.setItem(EXPLICIT_UTC_KEY, '1')
    else localStorage.removeItem(EXPLICIT_UTC_KEY)
  } catch {
    // no storage: the choice is simply not remembered
  }
}
