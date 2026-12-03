import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { mockApi, type MockOptions } from '../../test/mockApi'

/** The shell gate is 768 by 480, the expanded sidebar default starts at 1280 wide. */
function viewport(width: number, height = 800) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    matches: query.includes('80rem') ? width >= 1280 : width >= 768 && height >= 480,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
}

async function open(path: string, width: number, options: MockOptions = {}, height?: number) {
  viewport(width, height)
  window.history.replaceState(null, '', path)
  const api = mockApi(options)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } })
  render(
    <QueryClientProvider client={client}>
      <App />
    </QueryClientProvider>,
  )
  await waitFor(() => expect(screen.queryByText('Loading…')).toBeNull())
  return api
}

describe('the shell from 768 by 480 up', () => {
  it('shows the header and a navigation with two entries and marks the current one', async () => {
    await open('/', 1024)
    const sidebar = await screen.findByRole('link', { name: 'Skill Tree', current: 'page' })
    expect(sidebar.getAttribute('href')).toBe('/')
    expect(screen.getByRole('link', { name: 'Settings' }).getAttribute('href')).toBe('/settings')
    expect(screen.getAllByRole('main')).toHaveLength(1)
  })

  it('navigates without a page load, except for a modified click', async () => {
    await open('/', 1024)
    const settings = await screen.findByRole('link', { name: 'Settings' })
    fireEvent.click(settings, { ctrlKey: true })
    expect(window.location.pathname).toBe('/')
    fireEvent.click(settings)
    await screen.findByRole('heading', { name: 'Settings' })
    expect(window.location.pathname).toBe('/settings')
    expect(screen.getByRole('link', { name: 'Settings', current: 'page' })).toBeTruthy()
  })

  it('has no phone header and gives the tree a hidden heading and a fixed-height region', async () => {
    await open('/', 1024)
    await screen.findByRole('link', { name: 'Skill Tree', current: 'page' })
    const heading = await screen.findByRole('heading', { name: 'Skill Tree' })
    expect(heading.className).toContain('sr-only')
    expect(heading.parentElement!.className).toContain('overflow-hidden')
    expect(heading.parentElement!.className).toContain('--pw-header-h')
  })

  it('offers the app switcher only when the portal gives an apps url', async () => {
    const without = await open('/', 1024)
    await screen.findByRole('link', { name: 'Skill Tree', current: 'page' })
    expect(without.count('GET', '/api/v1/portal')).toBe(1)
    expect(screen.queryByRole('button', { name: 'Apps' })).toBeNull()
  })

  it('shows the switcher with the configured apps url, a failing apps.json does not break the shell', async () => {
    await open('/', 1024, { appsUrl: 'https://portal.example/apps.json' })
    expect(await screen.findByRole('button', { name: 'Apps' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Skill Tree', current: 'page' })).toBeTruthy()
  })

  it('signs out from the profile menu', async () => {
    const api = await open('/', 1024)
    fireEvent.click(await screen.findByRole('button', { name: 'Account: Ada Lovelace' }))
    const assign = vi.fn()
    vi.stubGlobal('location', { ...window.location, assign })
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Sign out' }))
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/'))
    expect(api.count('POST', '/api/v1/auth/logout')).toBe(1)
  })

  it('uses the Russian shell strings for a Russian user', async () => {
    await open('/', 1024, { settings: { locale: 'ru' } })
    expect(await screen.findByRole('button', { name: 'Аккаунт: Ada Lovelace' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Настройки' })).toBeTruthy()
  })
})

describe('the sidebar', () => {
  const toggle = () => screen.findByRole('button', { name: /navigation/i })

  it('starts as a rail below 1280', async () => {
    await open('/', 1024)
    expect((await toggle()).getAttribute('aria-expanded')).toBe('false')
  })

  it('starts expanded at 1280', async () => {
    await open('/', 1280)
    expect((await toggle()).getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps the explicit choice per device and survives blocked storage', async () => {
    await open('/', 1280)
    fireEvent.click(await toggle())
    expect(localStorage.getItem('skills.sidebar')).toBe('rail')
    expect((await toggle()).getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(await toggle())
    expect(localStorage.getItem('skills.sidebar')).toBe('expanded')
  })

  it('works for the session when storage throws', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    await open('/', 1280)
    fireEvent.click(await toggle())
    expect((await toggle()).getAttribute('aria-expanded')).toBe('false')
  })

  it('uses the stored choice at every width', async () => {
    localStorage.setItem('skills.sidebar', 'expanded')
    await open('/', 800)
    expect((await toggle()).getAttribute('aria-expanded')).toBe('true')
  })
})

describe('the phone layout', () => {
  it('has no widgets chrome and keeps the screen header at 390', async () => {
    const api = await open('/', 390)
    const header = (await screen.findByRole('heading', { name: 'Skill Tree' })).closest('header')!
    expect(within(header).getByRole('link', { name: 'Settings' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Apps' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Account/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /navigation/i })).toBeNull()
    expect(screen.getAllByRole('main')).toHaveLength(1)
    expect(api.count('GET', '/api/v1/portal')).toBe(0)
  })

  it('also applies to a phone in landscape (wide but short)', async () => {
    await open('/', 844, {}, 390)
    await screen.findByRole('heading', { name: 'Skill Tree' })
    expect(screen.queryByRole('button', { name: /navigation/i })).toBeNull()
  })
})

describe('About', () => {
  it('shows the source link and the licence', async () => {
    await open('/settings', 390)
    const link = await screen.findByRole('link', { name: 'Source code, opens in a new tab' })
    expect(link.getAttribute('href')).toBe('https://github.com/davydov-vyacheslav/javanix-skills')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(screen.getByText('AGPL-3.0-or-later')).toBeTruthy()
  })
})
