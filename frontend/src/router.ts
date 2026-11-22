import { useSyncExternalStore } from 'react'

// Three routes do not justify a router library: the location is the source of truth.
const EVENT = 'app:navigate'

function subscribe(callback: () => void): () => void {
  window.addEventListener('popstate', callback)
  window.addEventListener(EVENT, callback)
  return () => {
    window.removeEventListener('popstate', callback)
    window.removeEventListener(EVENT, callback)
  }
}

const snapshot = () => window.location.pathname + window.location.search

export function useLocation(): { path: string; search: URLSearchParams } {
  const url = useSyncExternalStore(subscribe, snapshot)
  const [path = '/', query = ''] = url.split('?')
  return { path, search: new URLSearchParams(query) }
}

export function navigate(to: string, replace = false): void {
  if (replace) window.history.replaceState(null, '', to)
  else window.history.pushState(null, '', to)
  window.dispatchEvent(new Event(EVENT))
}
