import { useSyncExternalStore } from 'react'

/**
 * The channel between the shell's sidebar (outside the tree screen) and the tree screen: the sidebar asks the camera to
 * go to a branch, the screen says which branch it is in. A request outlives the screen, so a click on /settings is
 * served once the tree screen has mounted.
 */
interface State {
  request: { id: string } | null
  currentId: string | null
}

let state: State = { request: null, currentId: null }
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

export const branchNav = {
  /** A new object per call, so a second request for the same branch moves the camera again. */
  go: (id: string) => set({ request: { id } }),
  served: () => set({ request: null }),
  setCurrent: (currentId: string | null) => set({ currentId }),
}

export function useBranchNav(): State {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify)
      return () => listeners.delete(notify)
    },
    () => state,
  )
}
