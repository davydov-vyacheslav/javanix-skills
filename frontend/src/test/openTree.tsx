import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { expect } from 'vitest'
import App from '../App'
import { mockApi, sampleTree, type MockOptions } from './mockApi'

/** Renders the app at `path` with a stateful mock server; 1280px wide unless told otherwise. */
export async function openTree(options: MockOptions = {}, path = '/', px = 1280) {
  Object.defineProperty(window, 'innerWidth', { value: px, configurable: true })
  window.history.replaceState(null, '', path)
  const api = mockApi(options)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } })
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  )
  await screen.findByRole('heading', { name: 'Skill Tree' })
  await waitFor(() => expect(screen.queryByText('Loading…')).toBeNull())
  return api
}

/** Id of a sample tree item by title (ids are deterministic). */
export const idOf = (title: string) => sampleTree().items.find((i) => i.title === title)!.id
