import { useEffect, useReducer, useRef, useState, useSyncExternalStore } from 'react'
import { todayIn } from '../../i18n/format'
import { navigate, useLocation } from '../../router'
import { edgeKey } from './model'
import type { Edge, TreeItem } from './queries'

const WIDE = 1024

const subscribeResize = (callback: () => void) => {
  window.addEventListener('resize', callback)
  return () => window.removeEventListener('resize', callback)
}

/** At least 1024px wide: the detail is a side panel, below it a bottom sheet. */
export function useWide(): boolean {
  return useSyncExternalStore(subscribeResize, () => window.innerWidth >= WIDE)
}

/**
 * Today in the user's zone, `undefined` until the zone is known (the browser's zone is never a stand-in). It is
 * recomputed whenever the page becomes visible or focused again, which covers a midnight passed in the background.
 */
export function useToday(timeZone: string | undefined): string | undefined {
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return timeZone ? todayIn(timeZone) : undefined
}

/**
 * Text for a polite live region, which only speaks when its text changes: announcing the sentence that is already
 * shown clears the region first and sets it again a moment later, so it is read again.
 */
export function useAnnouncer(): [string, (message: string) => void] {
  const [shown, setShown] = useState('')
  const current = useRef('')
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  return [
    shown,
    (message) => {
      window.clearTimeout(timer.current)
      const same = message !== '' && message === current.current
      current.current = message
      setShown(same ? '' : message)
      if (same) timer.current = window.setTimeout(() => setShown(message), 50)
    },
  ]
}

/**
 * Selection lives in the URL: `/?node=<id>`, `/?group=<id>` or `/?edge=<predecessor>,<successor>` (an edge has no id);
 * one at a time. Switching while something is open replaces the entry, so Back closes.
 */
export function useSelection() {
  const { search } = useLocation()
  const itemId = search.get('node') ?? search.get('group')
  const edge = itemId ? null : search.get('edge')
  const open = itemId !== null || edge !== null
  return {
    itemId,
    /** `predecessor,successor` of the selected edge (see `edgeKey`); it may no longer exist. */
    edge,
    selectItem: (item: TreeItem | null) =>
      navigate(item ? `/?${item.kind === 'node' ? 'node' : 'group'}=${item.id}` : '/', item === null || open),
    selectEdge: (selected: Edge | null) =>
      navigate(selected ? `/?edge=${edgeKey(selected)}` : '/', selected === null || open),
  }
}
