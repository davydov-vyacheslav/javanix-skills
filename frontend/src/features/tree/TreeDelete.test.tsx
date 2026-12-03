import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { sampleTree, type MockApi } from '../../test/mockApi'
import { idOf, openTree } from '../../test/openTree'

afterEach(() => Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true }))

const click = (scope: HTMLElement, name: string | RegExp) =>
  fireEvent.click(within(scope).getByRole('button', { name }))
const dialog = (name: string | RegExp) => screen.findByRole('dialog', { name })
const deletes = (api: MockApi) => api.calls.filter((c) => c.method === 'POST' && c.path.endsWith('items:delete'))
const titles = (api: MockApi) => api.tree.items.map((i) => i.title)
const status = () => screen.getByRole('status').textContent

async function openNode(title: string, options: Parameters<typeof openTree>[0] = {}) {
  const api = await openTree(options, `/?node=${idOf(title)}`)
  return { api, panel: await screen.findByRole('complementary', { name: title }) }
}

describe('delete from the detail panel', () => {
  it('asks a plain confirmation for a task without dependents', async () => {
    const { api, panel } = await openNode('B1')
    click(panel, 'Delete…')
    const box = await dialog('Delete B1?')
    expect(within(box).queryByRole('checkbox')).toBeNull()
    click(box, 'Delete')
    await waitFor(() => expect(titles(api)).not.toContain('B1'))
    expect(deletes(api)[0]!.body).toEqual({ ids: [idOf('B1')], recursive: false })
    expect(status()).toBe('B1 deleted')
    await waitFor(() => expect(window.location.search).toBe(''))
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  it('previews the dependents and sends recursive only after the confirmation', async () => {
    const { api, panel } = await openNode('5 km')
    click(panel, 'Delete…')
    const box = await dialog('Delete 5 km?')
    expect(within(box).getByText('and 2 more that depend on or are inside them:')).toBeTruthy()
    expect(within(box).getByText('10 km')).toBeTruthy()
    expect(within(box).getByText('B1')).toBeTruthy()
    const confirm = within(box).getByRole('button', { name: 'Delete' }) as HTMLButtonElement
    expect(confirm.disabled).toBe(true)
    fireEvent.click(within(box).getByRole('checkbox', { name: 'Also delete these items (2)' }))
    expect(confirm.disabled).toBe(false)
    fireEvent.click(confirm)
    await waitFor(() => expect(titles(api)).not.toContain('5 km'))
    expect(deletes(api)[0]!.body).toEqual({ ids: [idOf('5 km')], recursive: true })
    expect(titles(api)).not.toContain('B1')
  })

  it('collapses a long list of dependents behind a summary', async () => {
    const tree = sampleTree()
    const running = tree.items.find((i) => i.title === 'Running')!
    const extra = Array.from({ length: 6 }, (_, i) => ({
      ...tree.items.find((x) => x.title === 'B1')!,
      id: `00000000-0000-4000-8000-9999999999${String(i).padStart(2, '0')}`,
      title: `Extra ${i}`,
      parentId: running.id,
    }))
    tree.items.push(...extra)
    for (const e of extra) tree.edges.push({ predecessorId: idOf('5 km'), successorId: e.id })
    const { panel } = await openNode('5 km', { tree })
    click(panel, 'Delete…')
    const box = await dialog('Delete 5 km?')
    expect(within(box).getByText('Show all 8')).toBeTruthy()
    expect(within(box).getByText('Extra 5')).toBeTruthy()
  })

  it('turns into a report of the blocking links and says nothing was deleted', async () => {
    const edges = [
      { predecessorId: idOf('Diction'), successorId: idOf('B1') },
      { predecessorId: idOf('Soft skills'), successorId: idOf('Diction') },
    ]
    const { api, panel } = await openNode('B1', {
      treeProblem: { code: 'subtree_has_outside_edges', edges },
    })
    click(panel, 'Delete…')
    click(await dialog('Delete B1?'), 'Delete')
    const report = await dialog('These links connect the items to the rest of the tree')
    expect(within(report).getByText('Diction → B1')).toBeTruthy()
    expect(within(report).getByText('Group Soft skills (entry) → Diction')).toBeTruthy()
    expect(within(report).getByText(/Nothing was deleted\./)).toBeTruthy()
    expect(titles(api)).toContain('B1')
    // Diction is the outside end of both links
    fireEvent.click(within(report).getAllByRole('button', { name: 'Open Diction' })[0]!)
    expect(await screen.findByRole('complementary', { name: 'Diction' })).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows a translated failure with the atomicity note', async () => {
    const { panel } = await openNode('B1', { treeProblem: { code: 'not_found', status: 404 } })
    click(panel, 'Delete…')
    const box = await dialog('Delete B1?')
    click(box, 'Delete')
    expect((await within(box).findByRole('alert')).textContent).toBe('Not found. Nothing was deleted.')
  })

  it('never offers the root', async () => {
    const api = await openTree({}, `/?group=${idOf('Root')}`)
    expect(api.tree.items.find((i) => i.id === idOf('Root'))).toBeTruthy()
    const panel = await screen.findByRole('complementary', { name: 'Root' })
    expect(within(panel).queryByRole('button', { name: 'Delete…' })).toBeNull()
  })

  it('deletes a group with its content after the confirmation', async () => {
    const api = await openTree({}, `/?group=${idOf('English')}`)
    const panel = await screen.findByRole('complementary', { name: 'English' })
    click(panel, 'Delete…')
    const box = await dialog('Delete English?')
    expect(within(box).getByText('and 1 more that depend on or are inside them:')).toBeTruthy()
    fireEvent.click(within(box).getByRole('checkbox'))
    click(box, 'Delete')
    await waitFor(() => expect(titles(api)).not.toContain('English'))
    expect(deletes(api)[0]!.body).toEqual({ ids: [idOf('English')], recursive: true })
  })
})
