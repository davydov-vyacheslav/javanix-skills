import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ru } from '../../i18n/ru'
import { sampleTree, type MockApi } from '../../test/mockApi'
import { idOf, openTree } from '../../test/openTree'

afterEach(() => Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true }))

const click = (scope: HTMLElement, name: string | RegExp) =>
  fireEvent.click(within(scope).getByRole('button', { name }))
const dialog = (name: string | RegExp) => screen.findByRole('dialog', { name })
const posts = (api: MockApi) => api.calls.filter((c) => c.method === 'POST' && c.path.endsWith('/groups'))
/** Opens the root's panel and presses Add branch (the only entry once the tree has branches). */
async function startAddBranch(root = 'Root', add = 'Add branch') {
  fireEvent.click(await screen.findByRole('button', { name: root }))
  await screen.findByRole('heading', { name: root })
  fireEvent.click(screen.getByRole('button', { name: add }))
}
const status = () => screen.getByRole('status').textContent
const checkedColour = (scope: HTMLElement) =>
  within(within(scope).getByRole('radiogroup', { name: 'Colour' }))
    .getAllByRole('radio')
    .filter((r) => (r as HTMLInputElement).checked)
    .map((r) => r.getAttribute('aria-label'))

describe('add branch', () => {
  it.each([
    ['phone', 390],
    ['desktop', 1280],
  ])('creates a branch with the chosen colour from the root panel on a %s', async (_view, px) => {
    const api = await openTree({}, '/', px)
    await startAddBranch()
    const form = await dialog('Add branch')
    expect(within(form).getAllByRole('radio')).toHaveLength(8)
    // Sport is teal and Soft skills blue: red is the first colour nobody uses
    expect(checkedColour(form)).toEqual(['Red'])
    fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Projects' } })
    fireEvent.click(within(form).getByRole('radio', { name: 'Green' }))
    click(form, 'Create')
    await waitFor(() => expect(api.tree.items.map((i) => i.title)).toContain('Projects'))
    expect(posts(api)[0]!.body).toMatchObject({
      parentId: idOf('Root'),
      title: 'Projects',
      color: 'green',
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(status()).toBe('Projects created')
    expect((await screen.findAllByText('Projects')).length).toBeGreaterThan(0)
  })

  it('skips colours that other branches use', async () => {
    const tree = sampleTree()
    tree.items.find((i) => i.title === 'Sport')!.color = 'red'
    await openTree({ tree })
    await startAddBranch()
    expect(checkedColour(await dialog('Add branch'))).toEqual(['Orange'])
  })

  it('names the colours in the user language', async () => {
    await openTree({ settings: { locale: 'ru' } })
    await startAddBranch(ru['tree.root'], ru['tree.addBranch'])
    const form = await dialog(ru['tree.addBranch'])
    expect(within(form).getByRole('radio', { name: ru['color.red'] })).toBeTruthy()
  })

  it('moves between the swatches as one radio group', async () => {
    await openTree()
    await startAddBranch()
    const form = await dialog('Add branch')
    const group = within(form).getByRole('radiogroup', { name: 'Colour' })
    expect(
      within(group)
        .getAllByRole('radio')
        .every((r) => r.getAttribute('name') === 'branch-colour'),
    ).toBe(true)
  })

  it('invites to add the first branch in an empty tree', async () => {
    const root = sampleTree().items[0]!
    const api = await openTree({ tree: { items: [root], edges: [] } })
    expect(screen.getByText('The tree has no branches yet.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Add branch' }))
    const form = await dialog('Add branch')
    expect(checkedColour(form)).toEqual(['Red'])
    fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Sport' } })
    click(form, 'Create')
    await waitFor(() => expect(screen.queryByText('The tree has no branches yet.')).toBeNull())
    expect(api.tree.items.filter((i) => i.parentId === root.id)).toHaveLength(1)
    expect(screen.getByRole('button', { name: /^Sport, branch/ })).toBeTruthy()
  })

  it('keeps the dialog open with a translated error', async () => {
    await openTree({ treeProblem: { code: 'validation', status: 400 } })
    await startAddBranch()
    const form = await dialog('Add branch')
    fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'X' } })
    click(form, 'Create')
    expect((await within(form).findByRole('alert')).textContent).toBe('The value is not valid.')
  })
})

describe('item names', () => {
  it('stop at 20 characters with a live counter in the branch dialog', async () => {
    await openTree()
    await startAddBranch()
    const form = await dialog('Add branch')
    const field = within(form).getByLabelText('Title') as HTMLInputElement
    expect(field.maxLength).toBe(20)
    expect(within(form).getByText('0/20')).toBeTruthy()
    fireEvent.change(field, { target: { value: 'Advanced Kubernetes' } })
    expect(within(form).getByText('19/20')).toBeTruthy()
  })

  it('have a counter in the create and edit dialogs, and only nodes have notes', async () => {
    await openTree({}, `/?group=${idOf('Running')}`)
    const panel = await screen.findByRole('complementary', { name: 'Running' })
    click(panel, 'Add task')
    const create = await dialog('New task in Running')
    expect((within(create).getByLabelText('Title') as HTMLInputElement).maxLength).toBe(20)
    expect(within(create).getByText('0/20')).toBeTruthy()
    fireEvent.keyDown(create, { key: 'Escape' })
    click(panel, 'Edit')
    const group = await dialog('Edit Running')
    expect(within(group).getByText('7/20')).toBeTruthy()
    expect(within(group).queryByLabelText('Notes')).toBeNull()
    fireEvent.keyDown(group, { key: 'Escape' })
    fireEvent.click(screen.getByRole('button', { name: /^5 km\./ }))
    click(await screen.findByRole('complementary', { name: '5 km' }), 'Edit')
    const node = await dialog('Edit 5 km')
    expect(within(node).getByText('0/10000')).toBeTruthy()
    expect((within(node).getByLabelText('Notes') as HTMLTextAreaElement).maxLength).toBe(10000)
  })

  it('translate a rejected name', async () => {
    await openTree({
      treeProblem: { code: 'validation', status: 400, errors: [{ field: 'title', message: 'size' }] },
    })
    await startAddBranch()
    const form = await dialog('Add branch')
    fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'X' } })
    click(form, 'Create')
    expect((await within(form).findByRole('alert')).textContent).toBe('The name must be 1 to 20 characters.')
  })
})

describe('manage a branch', () => {
  const openBranch = async (title: string) => {
    const api = await openTree({}, `/?group=${idOf(title)}`)
    return { api, panel: await screen.findByRole('complementary', { name: title }) }
  }

  it('renames', async () => {
    const { api, panel } = await openBranch('Sport')
    click(panel, 'Edit')
    const form = await dialog('Edit Sport')
    fireEvent.change(within(form).getByLabelText('Title'), { target: { value: 'Fitness' } })
    click(form, 'Save')
    await waitFor(() => expect(api.tree.items.find((i) => i.id === idOf('Sport'))!.title).toBe('Fitness'))
    expect(await screen.findByRole('complementary', { name: 'Fitness' })).toBeTruthy()
  })

  it('recolours the branch and everything below it in the edit form', async () => {
    const { api, panel } = await openBranch('Sport')
    click(panel, 'Edit')
    const form = await dialog('Edit Sport')
    expect(checkedColour(form)).toEqual(['Teal'])
    fireEvent.click(within(form).getByRole('radio', { name: 'Green' }))
    click(form, 'Save')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    const patch = api.calls.find((c) => c.method === 'PATCH' && c.path.endsWith(idOf('Sport')))!
    expect(patch.body).toEqual({ title: 'Sport', color: 'green', version: 0 })
    expect(api.tree.items.find((i) => i.title === '10 km')!.effectiveColor).toBe('green')
  })

  it('does not show the colour in the view of a branch or a group', async () => {
    const { panel } = await openBranch('Sport')
    expect(within(panel).queryByText('Teal')).toBeNull()
    expect(within(panel).queryByText('Colour')).toBeNull()
  })

  it('offers no colour in the edit form of a group below a branch', async () => {
    const { panel } = await openBranch('Running')
    click(panel, 'Edit')
    const form = await dialog('Edit Running')
    expect(within(form).queryByRole('radiogroup')).toBeNull()
  })

  it('deletes a non-empty branch through the delete flow with its item count', async () => {
    const { api, panel } = await openBranch('Soft skills')
    click(panel, 'Delete…')
    const box = await dialog('Delete Soft skills?')
    expect(within(box).getByText('and 4 more that depend on or are inside them:')).toBeTruthy()
    fireEvent.click(within(box).getByRole('checkbox', { name: 'Also delete these items (4)' }))
    click(box, 'Delete')
    await waitFor(() => expect(api.tree.items.map((i) => i.title)).not.toContain('Soft skills'))
    const call = api.calls.find((c) => c.path.endsWith('items:delete'))!
    expect(call.body).toEqual({ ids: [idOf('Soft skills')], recursive: true })
    expect(api.tree.items.map((i) => i.title)).not.toContain('B1')
  })
})
