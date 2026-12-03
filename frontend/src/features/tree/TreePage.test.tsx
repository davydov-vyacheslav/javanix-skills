import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { mockApi, sampleTree } from '../../test/mockApi'
import { idOf, openTree } from '../../test/openTree'
import { demoTree } from './layoutFixtures'

// jsdom has no layout: the map gets a 1000 x 700 area so that fit and centre have something to work with
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 1000 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 700 })
})
afterEach(() => Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true }))

const mapItem = (name: RegExp | string) => screen.findByRole('button', { name })
const chip = (name: string) => screen.getByRole('button', { name })
const zoom = () => Number(document.querySelector('[data-zoom]')!.getAttribute('data-zoom'))
const key = (element: Element, k: string) => fireEvent.keyDown(element, { key: k })
const focused = () => document.activeElement?.getAttribute('aria-label')

describe('tree screen shell', () => {
  it('is the home route and links to settings and back', async () => {
    await openTree()
    fireEvent.click(screen.getByRole('link', { name: 'Settings' }))
    expect(await screen.findByLabelText('Language')).toBeTruthy()
    expect(window.location.pathname).toBe('/settings')
    fireEvent.click(screen.getByRole('link', { name: 'Back to the tree' }))
    await screen.findByRole('heading', { name: 'Skill Tree' })
    expect(window.location.pathname).toBe('/')
  })

  it('offers a retry when the tree fails to load', async () => {
    await openTree({ treeStatus: 500 })
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy()
  })

  it('shows the root and an Add branch call to action in an empty tree', async () => {
    const tree = sampleTree()
    await openTree({ tree: { items: [tree.items[0]!], edges: [] } })
    expect(await screen.findByText('The tree has no branches yet.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add branch' })).toBeTruthy()
    expect(screen.queryByRole('group', { name: 'Skill tree map' })).toBeNull()
  })

  it('has no view toggle, no collapse control, no select mode and no counters', async () => {
    await openTree()
    expect(screen.queryByRole('tab')).toBeNull()
    for (const name of [/collapse/i, /expand/i, /^select/i, /outline/i, /graph/i])
      expect(screen.queryByRole('button', { name })).toBeNull()
    expect(document.body.textContent).not.toMatch(/\d+\s*\/\s*\d+ done|\bof \d+\b/)
    expect(localStorage.length).toBe(0)
  })

  it('keeps the selection in the URL and drops it on close', async () => {
    await openTree()
    fireEvent.click(await mapItem(/^10 km\./))
    expect(window.location.search).toBe(`?node=${idOf('10 km')}`)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(window.location.search).toBe(''))
  })
})

describe('map', () => {
  it('has a button with a full name for the root, every pill and every node', async () => {
    await openTree()
    const map = screen.getByRole('group', { name: 'Skill tree map' })
    const named = (name: RegExp | string) => within(map).getByRole('button', { name })
    expect(named('Root')).toBeTruthy()
    expect(named('Sport, branch')).toBeTruthy()
    expect(named('Soft skills, branch')).toBeTruthy()
    expect(named('Running, group in Sport')).toBeTruthy()
    expect(named('English, group in Soft skills › Languages')).toBeTruthy()
    expect(named('5 km. Sport › Running. Done. Unlocks: 10 km')).toBeTruthy()
    expect(named('10 km. Sport › Running. Active, overdue. Depends on: 5 km. Unlocks: B1')).toBeTruthy()
    expect(
      named('B1. Soft skills › Languages › English. Locked, waiting for a predecessor. Depends on: 10 km'),
    ).toBeTruthy()
    expect(named('Diction. Soft skills. Not started, can start')).toBeTruthy()
  })

  it('draws the overdue marker only on a node that is open and late', async () => {
    const tree = sampleTree()
    tree.items.find((i) => i.title === '5 km')!.deadline = '2020-01-01'
    await openTree({ tree })
    const marker = (name: RegExp) => screen.getByRole('button', { name }).querySelector('circle[fill="var(--danger)"]')
    expect(marker(/^10 km\./)).not.toBeNull()
    expect(marker(/^5 km\./)).toBeNull()
    expect(marker(/^Diction\./)).toBeNull()
  })

  it('draws structure lines without arrows and every dependency with one, cross links dashed', async () => {
    await openTree()
    const paths = [...document.querySelectorAll('svg[role=group] path')]
    expect(paths.some((p) => p.getAttribute('stroke-width') === '1.6' && !p.getAttribute('marker-end'))).toBe(true)
    const arrows = paths.filter((p) => p.getAttribute('marker-end'))
    expect(arrows).toHaveLength(2) // 5 km -> 10 km inside Running, 10 km -> B1 across branches
    expect(arrows.filter((p) => p.getAttribute('stroke-dasharray') === '10 6')).toHaveLength(1)
  })

  it('marks the selection', async () => {
    await openTree()
    fireEvent.click(await mapItem(/^10 km\./))
    expect(screen.getByRole('button', { name: /^10 km\./ }).getAttribute('aria-current')).toBe('true')
  })

  it('selects a name pill, the empty area of a frame and the root', async () => {
    await openTree()
    fireEvent.click(screen.getByRole('button', { name: 'Sport, branch' }))
    expect(window.location.search).toBe(`?group=${idOf('Sport')}`)
    fireEvent.click(document.querySelector(`[data-frame-id="${idOf('Running')}"]`)!)
    expect(window.location.search).toBe(`?group=${idOf('Running')}`)
    fireEvent.click(screen.getByRole('button', { name: 'Root' }))
    expect(window.location.search).toBe(`?group=${idOf('Root')}`)
  })

  it('writes the layout audit and draws red rings only with ?debug', async () => {
    const info = vi.spyOn(console, 'info')
    await openTree({ tree: demoTree() })
    expect(info).toHaveBeenCalledWith('layout collisions', expect.objectContaining({ containment: [] }))
    expect(document.querySelector('[data-debug]')).toBeNull()
  })

  it('draws red rings on the colliding nodes with ?debug', async () => {
    await openTree({ tree: demoTree() }, '/?debug=1')
    expect(document.querySelectorAll('[data-debug=collision]').length).toBeGreaterThan(0)
  })
})

describe('camera', () => {
  it('zooms between 0.12 and 3 with the buttons and the wheel, and fits again', async () => {
    await openTree()
    const fit = zoom()
    for (let i = 0; i < 20; i++) fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(zoom()).toBe(3)
    for (let i = 0; i < 40; i++) fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }))
    expect(zoom()).toBe(0.12)
    fireEvent.click(screen.getByRole('button', { name: 'Fit to screen' }))
    expect(zoom()).toBeCloseTo(fit)
    fireEvent.wheel(document.querySelector('svg[role=group]')!.parentElement!, { deltaY: -400 })
    expect(zoom()).toBeGreaterThan(fit)
  })

  it('pans by dragging and ignores a click that ends a drag', async () => {
    Element.prototype.setPointerCapture = () => undefined
    await openTree()
    const svg = document.querySelector('svg[role=group]')!
    const transform = () => document.querySelector<SVGGElement>('[data-zoom]')!.style.transform
    const before = transform()
    fireEvent.pointerDown(svg, { pointerId: 1, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 160, clientY: 130 })
    fireEvent.pointerUp(svg, { pointerId: 1 })
    expect(transform()).not.toBe(before)
    fireEvent.click(svg)
    expect(window.location.search).toBe('')
  })

  it('opens a deep link with all branches, the node selected and the map centred on it', async () => {
    await openTree({}, `/?node=${idOf('B1')}`)
    const panel = await screen.findByRole('complementary', { name: 'B1' })
    expect(panel).toBeTruthy()
    expect(screen.getByRole('button', { name: 'All' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: /^10 km\./ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /^B1\./ }).getAttribute('aria-current')).toBe('true')
    const move = document.querySelector<SVGGElement>('[data-zoom]')!.style.transform
    expect(move).toMatch(/translate\(/)
  })
})

describe('branch chips', () => {
  it('filter to one branch, keep focus on the chip, and restore with the chip or All', async () => {
    await openTree()
    expect(chip('All').getAttribute('aria-pressed')).toBe('true')
    const sport = chip('Sport')
    sport.focus()
    fireEvent.click(sport)
    expect(sport.getAttribute('aria-pressed')).toBe('true')
    expect(chip('All').getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('button', { name: /^10 km\./ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^B1\./ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Soft skills, branch/ })).toBeNull()
    // the cross link 10 km -> B1 touches a hidden branch
    expect(document.querySelectorAll('svg[role=group] path[marker-end]')).toHaveLength(1)
    expect(document.activeElement).toBe(sport)
    fireEvent.click(sport)
    expect(await mapItem(/^B1\./)).toBeTruthy()
    expect(document.querySelectorAll('svg[role=group] path[marker-end]')).toHaveLength(2)
    fireEvent.click(chip('Soft skills'))
    expect(screen.queryByRole('button', { name: /^10 km\./ })).toBeNull()
    fireEvent.click(chip('All'))
    expect(await mapItem(/^10 km\./)).toBeTruthy()
  })

  it('close the panel of an item in a branch that gets hidden, and keep the root panel', async () => {
    await openTree({}, `/?node=${idOf('B1')}`)
    await screen.findByRole('complementary', { name: 'B1' })
    fireEvent.click(chip('Sport'))
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull())
    expect(window.location.search).toBe('')
    fireEvent.click(screen.getByRole('button', { name: 'Root' }))
    await screen.findByRole('complementary', { name: 'Root' })
    fireEvent.click(chip('Soft skills'))
    expect(screen.getByRole('complementary', { name: 'Root' })).toBeTruthy()
  })

  it('re-fits on a chip press with an item selected, and keeps the tab stop that survives the filter', async () => {
    await openTree({}, `/?node=${idOf('10 km')}`)
    await screen.findByRole('complementary', { name: '10 km' })
    const km10 = await mapItem(/^10 km\./)
    km10.focus()
    fireEvent.click(chip('Sport'))
    // the selected item stays open and the view is the fit of the branch, not the deep-link zoom
    expect(screen.getByRole('complementary', { name: '10 km' })).toBeTruthy()
    const view = () => document.querySelector<SVGGElement>('[data-zoom]')!.style.transform
    const afterChip = view()
    fireEvent.click(screen.getByRole('button', { name: 'Fit to screen' }))
    expect(view()).toBe(afterChip)
    const stop = screen.getAllByRole('button').find((b) => b.hasAttribute('data-item-id') && b.tabIndex === 0)
    expect(stop?.getAttribute('aria-label')).toMatch(/^10 km\./)
  })

  it('shows all branches again when the panel jumps to an item of a hidden branch', async () => {
    await openTree({}, `/?node=${idOf('10 km')}`)
    const panel = await screen.findByRole('complementary', { name: '10 km' })
    fireEvent.click(chip('Sport'))
    fireEvent.click(within(panel).getByRole('button', { name: /^B1/ }))
    expect(await screen.findByRole('complementary', { name: 'B1' })).toBeTruthy()
    expect(chip('All').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('status').textContent).toBe('Showing all branches')
    expect(window.location.search).toBe(`?node=${idOf('B1')}`)
    expect(await mapItem(/^B1\./)).toBeTruthy()
  })

  it('announce the filter in the status region, again when the sentence repeats', async () => {
    await openTree()
    fireEvent.click(chip('Sport'))
    expect(screen.getByRole('status').textContent).toBe('Showing only Sport')
    fireEvent.click(chip('All'))
    expect(screen.getByRole('status').textContent).toBe('Showing all branches')
    fireEvent.click(chip('All'))
    expect(screen.getByRole('status').textContent).toBe('')
    await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Showing all branches'))
  })
})

describe('map keyboard', () => {
  it('leaves keys with Alt, Ctrl or Meta to the browser', async () => {
    await openTree()
    const sport = await mapItem('Sport, branch')
    sport.focus()
    const before = zoom()
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey'] as const) {
      expect(fireEvent.keyDown(sport, { key: 'ArrowRight', [modifier]: true })).toBe(true)
      expect(fireEvent.keyDown(sport, { key: '+', [modifier]: true })).toBe(true)
    }
    expect(zoom()).toBe(before)
    expect(document.activeElement).toBe(sport)
    expect(fireEvent.keyDown(sport, { key: 'ArrowRight' })).toBe(false)
  })

  it('has one tab stop that follows focus', async () => {
    await openTree()
    const stops = () =>
      screen.getAllByRole('button').filter((b) => b.getAttribute('tabindex') === '0' && b.hasAttribute('data-item-id'))
    expect(stops()).toHaveLength(1)
    const item = await mapItem(/^B1\./)
    item.focus()
    await waitFor(() => expect(stops()).toEqual([item]))
  })

  it('moves to the first child, back toward the root and between siblings', async () => {
    await openTree()
    const sport = await mapItem('Sport, branch')
    sport.focus()
    key(sport, 'ArrowRight')
    expect(focused()).toBe('Running, group in Sport')
    key(document.activeElement!, 'ArrowRight')
    expect(focused()).toMatch(/^5 km\./)
    key(document.activeElement!, 'ArrowRight')
    expect(focused()).toMatch(/^10 km\./)
    expect(window.location.search).toBe('')
    key(document.activeElement!, 'ArrowLeft')
    expect(focused()).toMatch(/^5 km\./)
    key(document.activeElement!, 'ArrowLeft')
    key(document.activeElement!, 'ArrowLeft')
    expect(focused()).toBe('Sport, branch')
    key(document.activeElement!, 'ArrowDown')
    expect(focused()).toBe('Soft skills, branch')
    key(document.activeElement!, 'ArrowUp')
    expect(focused()).toBe('Sport, branch')
    key(document.activeElement!, 'ArrowLeft')
    expect(focused()).toBe('Root')
  })

  it('walks to a branch child that is a node and to its siblings in creation order', async () => {
    await openTree()
    const soft = await mapItem('Soft skills, branch')
    soft.focus()
    key(soft, 'ArrowRight')
    expect(focused()).toBe('Languages, group in Soft skills')
    key(document.activeElement!, 'ArrowDown')
    expect(focused()).toMatch(/^Diction\./)
    key(document.activeElement!, 'ArrowUp')
    expect(focused()).toBe('Languages, group in Soft skills')
  })

  it('opens the detail with Enter, focusing its heading, and closes it with Escape, keeping focus on the node', async () => {
    await openTree()
    const item = await mapItem(/^B1\./)
    item.focus()
    key(item, 'Enter')
    expect(window.location.search).toBe(`?node=${idOf('B1')}`)
    const panel = await screen.findByRole('complementary', { name: 'B1' })
    await waitFor(() => expect(document.activeElement).toBe(within(panel).getByRole('heading', { name: 'B1' })))
    key(panel, 'Escape')
    await waitFor(() => expect(window.location.search).toBe(''))
    await waitFor(() => expect(document.activeElement).toBe(item))
  })

  it('zooms with + and - and fits with 0', async () => {
    await openTree()
    const item = await mapItem(/^B1\./)
    item.focus()
    const fit = zoom()
    key(item, '+')
    expect(zoom()).toBeCloseTo(fit * 1.3)
    key(item, '-')
    key(item, '-')
    expect(zoom()).toBeLessThan(fit)
    key(item, '0')
    expect(zoom()).toBeCloseTo(fit)
  })
})

describe('dates and today', () => {
  const withDeadline = (deadline: string) => {
    const tree = sampleTree()
    tree.items.find((i) => i.title === '10 km')!.deadline = deadline
    return tree
  }
  const zonedToday = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date())
  const label = () => screen.getByRole('button', { name: /^10 km\./ }).getAttribute('aria-label')

  afterEach(() => vi.useRealTimers())

  it('uses the settings zone, not the browser zone, to decide what is overdue', async () => {
    // the day it is in Pago Pago (UTC-11) is over in Kiritimati (UTC+14) but not yet there
    const deadline = zonedToday('Pacific/Pago_Pago')
    await openTree({ tree: withDeadline(deadline), settings: { timezone: 'Pacific/Pago_Pago' } })
    expect(label()).not.toContain('overdue')
  })

  it('marks it overdue in a zone that is already a day further', async () => {
    const deadline = zonedToday('Pacific/Pago_Pago')
    await openTree({ tree: withDeadline(deadline), settings: { timezone: 'Pacific/Kiritimati' } })
    expect(label()).toContain('overdue')
  })

  it('shows nothing of the tree until the settings, and with them the zone, are known', async () => {
    window.history.replaceState(null, '', '/')
    const api = mockApi({ tree: withDeadline('2000-01-01') })
    const fetchMock = globalThis.fetch
    let release: () => void = () => undefined
    const gate = new Promise<void>((resolve) => (release = resolve))
    vi.stubGlobal('fetch', async (request: Request) => {
      if (new URL(request.url).pathname === '/api/v1/settings') await gate
      return fetchMock(request)
    })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000 } } })
    render(
      <QueryClientProvider client={client}>
        <App />
      </QueryClientProvider>,
    )
    await screen.findByRole('heading', { name: 'Skill Tree' })
    await waitFor(() => expect(api.count('GET', '/api/v1/tree')).toBe(1))
    expect(screen.queryByRole('button', { name: /^10 km\./ })).toBeNull()
    expect(screen.getByText('Loading…')).toBeTruthy()
    release()
    await mapItem(/^10 km\..*overdue/)
  })

  it('recomputes today when the page is shown again after midnight', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-06-05T23:59:00Z'))
    await openTree({ tree: withDeadline('2026-06-05') })
    expect(label()).not.toContain('overdue')
    vi.setSystemTime(new Date('2026-06-06T00:01:00Z'))
    fireEvent.focus(window)
    await waitFor(() => expect(label()).toContain('overdue'))
  })

  it('names the year of a date outside the current one in the panel', async () => {
    const tree = sampleTree()
    tree.items.find((i) => i.title === '5 km')!.completedOn = '2025-03-12'
    await openTree({ tree }, `/?node=${idOf('5 km')}`)
    const panel = await screen.findByRole('complementary', { name: '5 km' })
    expect(within(panel).getByText('Mar 12, 2025')).toBeTruthy()
  })
})

describe('detail panel', () => {
  it('shows a node with dates, notes and both dependency lists in a side panel', async () => {
    const tree = sampleTree()
    tree.items.find((i) => i.title === '10 km')!.details = 'Line one\nLine two'
    await openTree({ tree }, `/?node=${idOf('10 km')}`)
    const panel = await screen.findByRole('complementary', { name: '10 km' })
    expect(document.activeElement).toBe(within(panel).getByRole('heading', { name: '10 km' }))
    expect(within(panel).getByText('Started').nextSibling?.textContent).toBe('Mar 13')
    expect(within(panel).getByText(/overdue/)).toBeTruthy()
    expect(within(panel).getByText(/Line one/).textContent).toBe('Line one\nLine two')
    expect(
      within(within(panel).getByText('Depends on').parentElement!).getByRole('button', { name: /^5 km/ }),
    ).toBeTruthy()
    fireEvent.click(within(within(panel).getByText('Unlocks').parentElement!).getByRole('button', { name: /^B1/ }))
    expect(window.location.search).toBe(`?node=${idOf('B1')}`)
    expect(await screen.findByRole('complementary', { name: 'B1' })).toBeTruthy()
  })

  it('shows a group with its colour and counts, a branch included', async () => {
    await openTree({}, `/?group=${idOf('Sport')}`)
    const panel = await screen.findByRole('complementary', { name: 'Sport' })
    expect(within(panel).getByText('Branch')).toBeTruthy()
    expect(within(panel).getByText('Teal')).toBeTruthy()
    expect(within(panel).getByText('Tasks: 2. Groups: 1.')).toBeTruthy()
  })

  it('shows the root with Add branch and neither edit, colour nor delete', async () => {
    await openTree({}, `/?group=${idOf('Root')}`)
    const panel = await screen.findByRole('complementary', { name: 'Root' })
    expect(within(panel).getByRole('button', { name: 'Add branch' })).toBeTruthy()
    for (const name of ['Edit', 'Rename', 'Delete…', 'Change colour', 'Add task'])
      expect(within(panel).queryByRole('button', { name })).toBeNull()
    fireEvent.click(within(panel).getByRole('button', { name: 'Add branch' }))
    expect(await screen.findByRole('dialog', { name: 'Add branch' })).toBeTruthy()
  })

  it('is a modal bottom sheet on a phone that closes with Escape and returns focus', async () => {
    await openTree({}, '/', 390)
    const node = await mapItem(/^Diction\./)
    node.focus()
    fireEvent.click(node)
    const sheet = await screen.findByRole('dialog', { name: 'Diction' })
    expect(sheet.getAttribute('aria-modal')).toBe('true')
    fireEvent.keyDown(sheet, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(node))
  })

  it('closes on Back', async () => {
    await openTree({}, '/', 390)
    fireEvent.click(await mapItem(/^Diction\./))
    await screen.findByRole('dialog')
    window.history.replaceState(null, '', '/')
    window.dispatchEvent(new PopStateEvent('popstate'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })
})
