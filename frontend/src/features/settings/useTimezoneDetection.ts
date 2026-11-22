import { useEffect } from 'react'
import { deviceTimeZone, isExplicitUtc } from './timezone'
import { useUpdateSettings, type UserSettings } from './queries'

/** Sends the device zone only while the stored zone is the default UTC; never overwrites another zone. */
export function useTimezoneDetection(settings: UserSettings | undefined): void {
  const { mutate } = useUpdateSettings()
  const stored = settings?.timezone
  useEffect(() => {
    if (stored !== 'UTC') return
    const device = deviceTimeZone()
    if (device !== 'UTC' && !isExplicitUtc()) mutate({ timezone: device })
  }, [stored, mutate])
}
