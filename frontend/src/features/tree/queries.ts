import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { ApiError } from '../../api/problems'
import type { components } from '../../api/schema'

type Schemas = components['schemas']
export type Tree = Schemas['Tree']
export type TreeItem = Schemas['TreeItem']
export type Edge = Schemas['Edge']
export type BranchColor = Schemas['BranchColor']
export type CreateGroup = Schemas['CreateGroupRequest']
export type UpdateGroup = Schemas['UpdateGroupRequest']
export type CreateNode = Schemas['CreateNodeRequest']
export type UpdateNode = Schemas['UpdateNodeRequest']
export type Transition = Schemas['TransitionRequest']
export type DeleteItems = Schemas['DeleteItemsRequest']

export const TREE_KEY = ['tree'] as const

function unwrap<T>({ data, error }: { data?: T; error?: unknown }): T {
  if (error) throw new ApiError(error)
  return data as T
}

export function useTree(enabled = true) {
  return useQuery({
    queryKey: TREE_KEY,
    enabled,
    queryFn: async () => unwrap(await api.GET('/api/v1/tree')),
  })
}

/** A mutation that refetches the tree afterwards; the server answer is the only truth (no optimistic update). */
function useTreeMutation<V, R>(run: (variables: V) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: run,
    // also after a failure: a conflict or a rule violation usually means the cached tree is stale
    onSettled: () => qc.invalidateQueries({ queryKey: TREE_KEY }),
  })
}

/** The caller generates `body.id` (crypto.randomUUID()) when its dialog opens, so a double submit is idempotent. */
export const useCreateGroup = () =>
  useTreeMutation(async (body: CreateGroup) => unwrap(await api.POST('/api/v1/groups', { body })))

export const useUpdateGroup = () =>
  useTreeMutation(async ({ id, ...body }: UpdateGroup & { id: string }) =>
    unwrap(await api.PATCH('/api/v1/groups/{id}', { params: { path: { id } }, body })),
  )

export const useCreateNode = () =>
  useTreeMutation(async (body: CreateNode) => unwrap(await api.POST('/api/v1/nodes', { body })))

export const useUpdateNode = () =>
  useTreeMutation(async ({ id, ...body }: UpdateNode & { id: string }) =>
    unwrap(await api.PATCH('/api/v1/nodes/{id}', { params: { path: { id } }, body })),
  )

export const useTransitionNode = () =>
  useTreeMutation(async ({ id, ...body }: Transition & { id: string }) =>
    unwrap(await api.POST('/api/v1/nodes/{id}/transitions', { params: { path: { id } }, body })),
  )

export const useCreateEdge = () =>
  useTreeMutation(async (body: Edge) => unwrap(await api.POST('/api/v1/edges', { body })))

const deleteEdgeRequest = async ({ predecessorId, successorId }: Edge) =>
  unwrap(
    await api.DELETE('/api/v1/edges/{predecessorId}/{successorId}', {
      params: { path: { predecessorId, successorId } },
    }),
  )

export const useDeleteEdge = () => useTreeMutation(deleteEdgeRequest)

/**
 * Rewiring: edges have no update endpoint, so the new edge is added first and the old one removed. If the removal is
 * refused the added edge is removed again, so no stray edge stays, and the refusal is thrown.
 */
export const useMoveEdge = () =>
  useTreeMutation(async ({ add, remove }: { add: Edge; remove: Edge }) => {
    unwrap(await api.POST('/api/v1/edges', { body: add }))
    try {
      await deleteEdgeRequest(remove)
    } catch (e) {
      await deleteEdgeRequest(add).catch(() => undefined)
      throw e
    }
  })

export const useDeleteItems = () =>
  useTreeMutation(async (body: DeleteItems) => unwrap(await api.POST('/api/v1/items:delete', { body })))
