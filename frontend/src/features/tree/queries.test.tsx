import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { ApiError, errorKey } from '../../api/problems'
import { mockApi } from '../../test/mockApi'
import { useDeleteItems, useTransitionNode, useTree, useUpdateNode, type Tree } from './queries'

const byTitle = (tree: Tree, title: string) => tree.items.find((i) => i.title === title)!

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return wrapper
}

describe('tree queries', () => {
  it('reads the tree', async () => {
    const api = mockApi()
    const { result } = renderHook(() => useTree(), { wrapper: setup() })
    await waitFor(() => expect(result.current.data).toBeDefined())
    expect(result.current.data?.items).toHaveLength(api.tree.items.length)
  })

  it('sends the mutation and refetches the tree', async () => {
    const api = mockApi()
    const wrapper = setup()
    const { result } = renderHook(() => ({ tree: useTree(), transition: useTransitionNode() }), { wrapper })
    await waitFor(() => expect(result.current.tree.data).toBeDefined())
    const node = byTitle(api.tree, 'Diction')
    await act(() => result.current.transition.mutateAsync({ id: node.id, to: 'active', date: '2026-04-01' }))
    const call = api.calls.find((c) => c.method === 'POST' && c.path === `/api/v1/nodes/${node.id}/transitions`)
    expect(call?.body).toEqual({ to: 'active', date: '2026-04-01' })
    await waitFor(() => expect(api.count('GET', '/api/v1/tree')).toBe(2))
  })

  it('puts the id in the path and the rest in the body', async () => {
    const api = mockApi()
    const { result } = renderHook(() => useUpdateNode(), { wrapper: setup() })
    await act(() => result.current.mutateAsync({ id: byTitle(api.tree, '5 km').id, title: 'Five', version: 0 }))
    expect(api.patches()).toEqual([{ title: 'Five', version: 0 }])
  })

  it('sends delete answers with 204 as success', async () => {
    const api = mockApi()
    const { result } = renderHook(() => useDeleteItems(), { wrapper: setup() })
    const ids = [byTitle(api.tree, 'Diction').id]
    await act(() => result.current.mutateAsync({ ids, recursive: false }))
    expect(api.calls.at(-1)?.body).toEqual({ ids, recursive: false })
  })

  it('keeps the problem body on a tree rule violation', async () => {
    const itemId = '00000000-0000-4000-8000-0000000000aa'
    mockApi({ treeProblem: { code: 'has_successors', itemIds: [itemId] } })
    const { result } = renderHook(() => useTransitionNode(), { wrapper: setup() })
    const error = await result.current.mutateAsync({ id: itemId, to: 'archived' }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).key).toBe('has_successors')
    expect((error as ApiError).problem?.itemIds).toEqual([itemId])
    expect(errorKey(error)).toBe('errors.has_successors')
  })

  it('falls back to unknown for a code it does not know', () => {
    expect(errorKey(new ApiError({ code: 'brand_new', title: 'x', status: 409 }))).toBe('errors.unknown')
  })
})
