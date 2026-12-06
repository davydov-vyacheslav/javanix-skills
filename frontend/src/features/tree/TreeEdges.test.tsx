import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ru } from '../../i18n/ru'
import { sampleTree, type MockApi } from '../../test/mockApi'
import { idOf, openTree } from '../../test/openTree'

beforeEach(() => {
  SVGElement.prototype.setPointerCapture = vi.fn()
})
afterEach(() => Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true }))

const key = (from: string, to: string) => `${idOf(from)},${idOf(to)}`
const edgeEl = (from: string, to: string) => document.querySelector(`[data-edge="${key(from, to)}"]`)!
const svg = () => document.querySelector('svg[role="group"]')!
const nodeEl = (title: string) => document.querySelector(`[data-item-id="${idOf(title)}"]`)!
const handle = (end: 'start' | 'end') => document.querySelector(`[data-handle="${end}"]`)!
const panel = (name: string) => screen.findByRole('complementary', { name })
const edgeCalls = (api: MockApi) => api.calls.filter((c) => c.path.includes('/edges'))
const call = (c: { method: string; path: string }) =>
  `${c.method} ${c.path.replace('/api/v1/edges', '').replace(/[0-9a-f-]{36}/g, (m) => m.slice(-2))}`
const FAR = { clientX: 4000, clientY: 4000 }

function at(title: string) {
  const [x, y] = nodeEl(title)
    .getAttribute('transform')!
    .match(/-?[\d.]+/g)!
    .map(Number)
  return { clientX: x!, clientY: y! }
}
const drag = (end: 'start' | 'end') => fireEvent.pointerDown(handle(end), { pointerId: 1, pointerType: 'mouse' })
const move = (to: { clientX: number; clientY: number }) => fireEvent.pointerMove(svg(), { pointerId: 1, ...to })
const release = (to: { clientX: number; clientY: number }) => fireEvent.pointerUp(svg(), { pointerId: 1, ...to })

describe('selecting an arrow', () => {
  it('selects on a click, keeps it in the URL and shows the panel, the highlight and the handles', async () => {
    await openTree()
    const edge = edgeEl('5 km', '10 km')
    expect(screen.getByRole('button', { name: 'From 5 km to 10 km' })).toBe(edge)
    expect(edge.querySelector('path[stroke="transparent"]')!.getAttribute('stroke-width')).toBe('44')
    expect(document.querySelector('[data-edge-halo]')).toBeNull()
    expect(document.querySelector('[data-handle]')).toBeNull()
    fireEvent.click(edge)
    expect(window.location.search).toBe(`?edge=${key('5 km', '10 km')}`)
    const p = await panel('From 5 km to 10 km')
    expect(within(p).getByRole('img', { name: 'Dependency' })).toBeTruthy()
    expect(edge.getAttribute('aria-current')).toBe('true')
    expect(edge.querySelector('[data-edge-halo]')).toBeTruthy()
    expect(handle('start')).toBeTruthy()
    expect(handle('end')).toBeTruthy()
  })

  it('is restored from the URL on a reload', async () => {
    await openTree({}, `/?edge=${key('10 km', 'B1')}`)
    expect(await panel('From 10 km to B1')).toBeTruthy()
    expect(edgeEl('10 km', 'B1').getAttribute('aria-current')).toBe('true')
    expect(edgeEl('5 km', '10 km').getAttribute('aria-current')).toBeNull()
  })

  it('ignores an edge that does not exist', async () => {
    await openTree({}, `/?edge=${idOf('B1')},${idOf('5 km')}`)
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  it('and an item exclude each other', async () => {
    await openTree({}, `/?node=${idOf('10 km')}`)
    await panel('10 km')
    fireEvent.click(edgeEl('5 km', '10 km'))
    expect(window.location.search).toBe(`?edge=${key('5 km', '10 km')}`)
    await panel('From 5 km to 10 km')
    expect(screen.queryByRole('complementary', { name: '10 km' })).toBeNull()
    fireEvent.click(nodeEl('B1'))
    expect(window.location.search).toBe(`?node=${idOf('B1')}`)
    await panel('B1')
    expect(edgeEl('5 km', '10 km').getAttribute('aria-current')).toBeNull()
    expect(document.querySelector('[data-handle]')).toBeNull()
  })

  it('closes with Escape on the panel, and with the close button', async () => {
    await openTree({}, `/?edge=${key('5 km', '10 km')}`)
    fireEvent.keyDown(await panel('From 5 km to 10 km'), { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('complementary')).toBeNull())
    expect(window.location.search).toBe('')
    fireEvent.click(edgeEl('5 km', '10 km'))
    fireEvent.click(within(await panel('From 5 km to 10 km')).getByRole('button', { name: 'Close' }))
    expect(window.location.search).toBe('')
  })

  it('is reachable by keyboard: Enter on a focused arrow, and the dependency rows of the panels', async () => {
    await openTree({}, `/?node=${idOf('10 km')}`)
    const edge = edgeEl('5 km', '10 km')
    ;(edge as SVGElement).focus()
    fireEvent.keyDown(edge, { key: 'Enter' })
    expect(window.location.search).toBe(`?edge=${key('5 km', '10 km')}`)
    await panel('From 5 km to 10 km')
    // a row of the panel of 10 km selects the arrow to B1
    fireEvent.click(within(await screen.findByRole('complementary')).getByRole('button', { name: /^10 km/ }))
    fireEvent.click(within(await panel('10 km')).getByRole('button', { name: 'Open dependency from 10 km to B1' }))
    expect(window.location.search).toBe(`?edge=${key('10 km', 'B1')}`)
    await panel('From 10 km to B1')
  })
})

describe('the panel of an arrow', () => {
  it('names both ends as links that select them, with their kind icon and status', async () => {
    await openTree({}, `/?edge=${key('5 km', '10 km')}`)
    const p = within(await panel('From 5 km to 10 km'))
    expect(p.getByRole('heading', { name: 'From' })).toBeTruthy()
    expect(p.getByRole('heading', { name: 'To' })).toBeTruthy()
    const from = p.getByRole('button', { name: /^5 km/ })
    expect(from.textContent).toContain('Done')
    fireEvent.click(p.getByRole('button', { name: /^10 km/ }))
    expect(window.location.search).toBe(`?node=${idOf('10 km')}`)
    expect(await panel('10 km')).toBeTruthy()
  })

  it('does not block Delete in advance, not even for the last way into a task', async () => {
    await openTree({}, `/?edge=${key('10 km', 'B1')}`)
    const del = within(await panel('From 10 km to B1')).getByRole('button', { name: 'Delete…' })
    expect((del as HTMLButtonElement).disabled).toBe(false)
    expect(del.getAttribute('data-tone')).toBe('danger')
    expect(screen.queryByText('Add another dependency first')).toBeNull()
  })

  it('deletes an edge between two done tasks: the request is sent and the edge is gone', async () => {
    const tree = sampleTree()
    for (const title of ['5 km', '10 km'])
      Object.assign(
        tree.items.find((i) => i.title === title)!,
        { status: 'done' },
      )
    const api = await openTree({ tree }, `/?edge=${key('5 km', '10 km')}`)
    fireEvent.click(within(await panel('From 5 km to 10 km')).getByRole('button', { name: 'Delete…' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(edgeCalls(api).filter((c) => c.method === 'DELETE')).toHaveLength(1)
    expect(api.tree.edges.some((e) => e.predecessorId === idOf('5 km') && e.successorId === idOf('10 km'))).toBe(false)
    expect(screen.getByRole('status').textContent).toBe('Dependency removed')
  })

  it('deletes after a confirmation and clears the selection', async () => {
    const api = await openTree({}, `/?edge=${key('10 km', 'B1')}`)
    fireEvent.click(within(await panel('From 10 km to B1')).getByRole('button', { name: 'Delete…' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete the dependency from 10 km to B1?' })
    expect(edgeCalls(api).filter((c) => c.method === 'DELETE')).toHaveLength(0)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(edgeCalls(api).filter((c) => c.method === 'DELETE')).toHaveLength(1)
    expect(api.tree.edges.some((e) => e.predecessorId === idOf('10 km') && e.successorId === idOf('B1'))).toBe(false)
    expect(screen.getByRole('status').textContent).toBe('Dependency removed')
    expect(window.location.search).toBe('')
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  it('cancels the confirmation without a request', async () => {
    const api = await openTree({}, `/?edge=${key('10 km', 'B1')}`)
    fireEvent.click(within(await panel('From 10 km to B1')).getByRole('button', { name: 'Delete…' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(edgeCalls(api).filter((c) => c.method === 'DELETE')).toHaveLength(0)
    expect(window.location.search).toBe(`?edge=${key('10 km', 'B1')}`)
  })

  it('keeps the dialog open and shows the refusal in the user language', async () => {
    const api = await openTree(
      { settings: { locale: 'ru' }, treeProblem: { code: 'last_incoming_edge' } },
      `/?edge=${key('10 km', 'B1')}`,
    )
    fireEvent.click(await screen.findByRole('button', { name: ru['tree.action.delete'] }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: ru['tree.delete.confirm'] }))
    expect((await within(dialog).findByRole('alert')).textContent).toBe(ru['errors.last_incoming_edge'])
    expect(api.tree.edges.some((e) => e.predecessorId === idOf('10 km') && e.successorId === idOf('B1'))).toBe(true)
    expect(window.location.search).toBe(`?edge=${key('10 km', 'B1')}`)
  })
})

describe('the context menu of an arrow', () => {
  it('opens on a right click and selects the arrow: an info row and Delete, no go-to items', async () => {
    await openTree()
    fireEvent.contextMenu(edgeEl('5 km', '10 km'))
    const menu = await screen.findByRole('menu', { name: 'Actions for From 5 km to 10 km' })
    expect(window.location.search).toBe(`?edge=${key('5 km', '10 km')}`)
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((m) => m.textContent),
    ).toEqual(['Delete…'])
    expect(within(menu).getByRole('menuitem', { name: 'Delete…' }).getAttribute('data-tone')).toBe('danger')
    // the info row is text in the menu, not an item
    const info = within(menu).getByText('From 5 km to 10 km')
    expect(info.getAttribute('role')).toBe('presentation')
    expect(within(menu).queryByRole('menuitem', { name: /From 5 km/ })).toBeNull()
    expect(within(menu).queryByText(/Go to/)).toBeNull()
    // focus goes to the action, not to the info row
    expect(document.activeElement).toBe(within(menu).getByRole('menuitem', { name: 'Delete…' }))
  })

  it('opens again on a right click on the arrow that is already selected', async () => {
    await openTree({}, `/?edge=${key('5 km', '10 km')}`)
    await panel('From 5 km to 10 km')
    fireEvent.contextMenu(edgeEl('5 km', '10 km'))
    expect(await screen.findByRole('menu', { name: 'Actions for From 5 km to 10 km' })).toBeTruthy()
  })

  it('opens on a right click on a handle of the selected arrow, which covers much of a short arrow', async () => {
    await openTree({}, `/?edge=${key('5 km', '10 km')}`)
    await panel('From 5 km to 10 km')
    for (const end of ['start', 'end'] as const) {
      fireEvent.contextMenu(handle(end))
      expect(await screen.findByRole('menu', { name: 'Actions for From 5 km to 10 km' })).toBeTruthy()
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    }
  })

  it('does not start dragging an end with the right mouse button or ctrl-click', async () => {
    const api = await openTree({}, `/?edge=${key('5 km', '10 km')}`)
    await panel('From 5 km to 10 km')
    fireEvent.pointerDown(handle('end'), { pointerId: 1, pointerType: 'mouse', button: 2 })
    fireEvent.pointerDown(handle('end'), { pointerId: 2, pointerType: 'mouse', button: 0, ctrlKey: true })
    release(at('B1'))
    fireEvent.pointerUp(svg(), { pointerId: 2, ...at('B1') })
    expect(edgeCalls(api)).toEqual([])
    // and the context menu still works afterwards
    fireEvent.contextMenu(handle('start'))
    expect(await screen.findByRole('menu', { name: 'Actions for From 5 km to 10 km' })).toBeTruthy()
  })

  it('opens the confirmation from Delete', async () => {
    await openTree({})
    fireEvent.contextMenu(edgeEl('10 km', 'B1'))
    fireEvent.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: 'Delete…' }))
    expect(await screen.findByRole('dialog', { name: 'Delete the dependency from 10 km to B1?' })).toBeTruthy()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('opens with Shift+F10 on a focused arrow and with the Menu key from the panel of the selected arrow', async () => {
    await openTree()
    const edge = edgeEl('5 km', '10 km') as SVGElement
    edge.focus()
    fireEvent.keyDown(edge, { key: 'F10', shiftKey: true })
    const menu = await screen.findByRole('menu', { name: 'Actions for From 5 km to 10 km' })
    fireEvent.keyDown(menu, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    // the selection stays and the panel is still there
    const p = await panel('From 5 km to 10 km')
    fireEvent.keyDown(within(p).getByRole('heading', { name: 'From 5 km to 10 km' }), { key: 'ContextMenu' })
    expect(await screen.findByRole('menu', { name: 'Actions for From 5 km to 10 km' })).toBeTruthy()
  })

  it('on a phone only highlights the arrow while the menu is open: no sheet, nothing selected afterwards', async () => {
    await openTree({}, '/', 390)
    fireEvent.contextMenu(edgeEl('5 km', '10 km'))
    await screen.findByRole('menu')
    expect(window.location.search).toBe('')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(edgeEl('5 km', '10 km').getAttribute('aria-current')).toBe('true')
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
    expect(edgeEl('5 km', '10 km').getAttribute('aria-current')).toBeNull()
  })

  it('opens the panel of an arrow as a sheet on a phone', async () => {
    await openTree({}, '/', 390)
    fireEvent.click(edgeEl('5 km', '10 km'))
    expect(await screen.findByRole('dialog', { name: 'From 5 km to 10 km' })).toBeTruthy()
  })
})

describe('dragging an end of the selected arrow', () => {
  const open = (options: Parameters<typeof openTree>[0] = {}, from = '10 km', to = 'B1') =>
    openTree(options, `/?edge=${key(from, to)}`)

  it('moves the end to another task: adds the new edge first, then removes the old one, and selects the new edge', async () => {
    const api = await open()
    drag('end')
    move(at('Diction'))
    // while dragging, valid targets are not dimmed and the others are
    expect(nodeEl('Diction').getAttribute('opacity')).toBeNull()
    expect(nodeEl('5 km').getAttribute('opacity')).toBe('0.35')
    expect(document.querySelector('line[marker-end]')).toBeTruthy()
    release(at('Diction'))
    await waitFor(() => expect(window.location.search).toBe(`?edge=${key('10 km', 'Diction')}`))
    expect(edgeCalls(api).map(call)).toEqual(['POST ', `DELETE /${idOf('10 km').slice(-2)}/${idOf('B1').slice(-2)}`])
    expect(edgeCalls(api)[0]!.body).toEqual({ predecessorId: idOf('10 km'), successorId: idOf('Diction') })
    expect(api.tree.edges.some((e) => e.successorId === idOf('B1') && e.predecessorId === idOf('10 km'))).toBe(false)
    expect(screen.getByRole('status').textContent).toBe('Dependency now from 10 km to Diction')
    expect(await panel('From 10 km to Diction')).toBeTruthy()
    expect(document.querySelector('line[marker-end]')).toBeNull()
  })

  it('moves the start to another task', async () => {
    const api = await open({}, '5 km', '10 km')
    drag('start')
    move(at('Diction'))
    release(at('Diction'))
    await waitFor(() => expect(window.location.search).toBe(`?edge=${key('Diction', '10 km')}`))
    expect(edgeCalls(api).map((c) => c.method)).toEqual(['POST', 'DELETE'])
    expect(edgeCalls(api)[0]!.body).toEqual({ predecessorId: idOf('Diction'), successorId: idOf('10 km') })
    expect(api.tree.edges.some((e) => e.predecessorId === idOf('5 km') && e.successorId === idOf('10 km'))).toBe(false)
    expect(await panel('From Diction to 10 km')).toBeTruthy()
  })

  it('removes the edge it just added when the removal of the old one is refused, and shows the translated error', async () => {
    const api = await open({ settings: { locale: 'ru' } })
    const real = globalThis.fetch
    // the second request of the move fails: the old edge may not go
    vi.stubGlobal('fetch', async (request: Request) =>
      request.method === 'DELETE' && request.url.endsWith(`${idOf('10 km')}/${idOf('B1')}`)
        ? (api.calls.push({
            method: 'DELETE',
            path: new URL(request.url).pathname,
            body: undefined,
            headers: request.headers,
          }),
          new Response(JSON.stringify({ title: 'x', status: 409, code: 'last_incoming_edge' }), {
            status: 409,
            headers: { 'Content-Type': 'application/problem+json' },
          }))
        : real(request),
    )
    drag('end')
    move(at('Diction'))
    release(at('Diction'))
    expect((await screen.findByRole('alert')).textContent).toBe(ru['errors.last_incoming_edge'])
    // add, refused delete of the old, delete of the one added
    await waitFor(() => expect(edgeCalls(api)).toHaveLength(3))
    expect(edgeCalls(api).map((c) => c.method)).toEqual(['POST', 'DELETE', 'DELETE'])
    expect(edgeCalls(api)[2]!.path.endsWith(`${idOf('10 km')}/${idOf('Diction')}`)).toBe(true)
    // no stray edge, the original stays, and so does the selection
    expect(api.tree.edges.some((e) => e.predecessorId === idOf('10 km') && e.successorId === idOf('Diction'))).toBe(
      false,
    )
    expect(api.tree.edges.some((e) => e.predecessorId === idOf('10 km') && e.successorId === idOf('B1'))).toBe(true)
    expect(window.location.search).toBe(`?edge=${key('10 km', 'B1')}`)
    vi.stubGlobal('fetch', real)
  })

  it('changes nothing when adding the new edge is refused, and says why', async () => {
    const api = await open({ settings: { locale: 'ru' }, treeProblem: { code: 'edge_violates_invariant' } })
    drag('end')
    move(at('Diction'))
    release(at('Diction'))
    expect((await screen.findByRole('alert')).textContent).toBe(ru['errors.edge_violates_invariant'])
    expect(edgeCalls(api).map((c) => c.method)).toEqual(['POST'])
    expect(window.location.search).toBe(`?edge=${key('10 km', 'B1')}`)
  })

  it('sends nothing and says so when dropped on a task that cannot be the end', async () => {
    const api = await open()
    drag('end')
    // 5 km leads to 10 km: 10 km -> 5 km would be a loop
    move(at('5 km'))
    release(at('5 km'))
    expect((await screen.findByRole('alert')).textContent).toContain('cannot be linked')
    expect(api.calls.filter((c) => c.method !== 'GET')).toHaveLength(0)
  })

  it('does nothing on the same task, on empty space, with Escape or a cancelled pointer', async () => {
    const api = await open()
    drag('end')
    move(at('B1'))
    release(at('B1'))
    drag('end')
    move(FAR)
    release(FAR)
    expect(screen.queryByRole('dialog')).toBeNull()
    drag('end')
    move(at('Diction'))
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(document.querySelector('line[marker-end]')).toBeNull()
    release(at('Diction'))
    drag('start')
    move(at('Diction'))
    fireEvent.pointerCancel(svg(), { pointerId: 1 })
    expect(document.querySelector('line[marker-end]')).toBeNull()
    expect(api.calls.filter((c) => c.method !== 'GET')).toHaveLength(0)
    expect(screen.getByRole('complementary', { name: 'From 10 km to B1' })).toBeTruthy()
    expect(window.location.search).toBe(`?edge=${key('10 km', 'B1')}`)
  })

  it('does not pan the map while an end is dragged', async () => {
    await open()
    const before = document.querySelector('[data-zoom]')!.getAttribute('style')
    drag('end')
    move(FAR)
    expect(document.querySelector('[data-zoom]')!.getAttribute('style')).toBe(before)
  })
})
