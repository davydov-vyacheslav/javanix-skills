import { afterEach, beforeEach, vi } from 'vitest'
import { cleanup, configure } from '@testing-library/react'

// the tree screen is a lazy chunk: its first import in a worker can take longer than the default second
configure({ asyncUtilTimeout: 5000 })

const phone = (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
})

beforeEach(() => {
  window.history.replaceState(null, '', '/')
  // the map writes its layout audit after every layout
  // jsdom has no matchMedia: the phone layout (narrow, short of the shell gate) unless a test stubs it
  vi.stubGlobal('matchMedia', phone)
  vi.spyOn(console, 'info').mockImplementation(() => undefined)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  Object.defineProperty(navigator, 'languages', { value: ['en-US'], configurable: true })
  Object.defineProperty(navigator, 'language', { value: 'en-US', configurable: true })
})
