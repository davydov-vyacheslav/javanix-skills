import { useSyncExternalStore } from 'react'

// One gate for the widgets shell: 768px wide and 480px high. The height clause keeps a phone in landscape on the phone layout.
const SHELL = '(min-width: 48rem) and (min-height: 30rem)'

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query)
      list.addEventListener('change', notify)
      return () => list.removeEventListener('change', notify)
    },
    () => window.matchMedia(query).matches,
  )
}

/** True when the widgets shell frames the app; below it the phone layout applies. */
export const useShell = () => useMedia(SHELL)
