import type { Point, Seg } from './geometry'
import type { NodeLayout } from './layout'
import type { TreeModel } from './model'
import type { Edge } from './queries'

/** Screen px within which a drop lands on a node (half of the 44 px touch target). */
const DROP = 22

/**
 * Whether a link from `fromId` to `toId` is worth sending: both are tasks, not the same one, the source is not
 * archived (nothing depends on an archived task), the link does not exist and does not close a loop. The server
 * decides in the end (statuses, limits); this only dims what can never work.
 */
export function canConnect(model: TreeModel, fromId: string, toId: string): boolean {
  const from = model.itemById(fromId)
  const to = model.itemById(toId)
  if (!from || !to || from.kind !== 'node' || to.kind !== 'node' || from.id === to.id) return false
  if (from.status === 'archived' || model.successors(from).some((s) => s.id === to.id)) return false
  // a loop: the target already leads back to the source
  const seen = new Set([to.id])
  const queue = [to]
  for (const next of queue)
    for (const s of model.successors(next)) {
      if (s.id === from.id) return false
      if (!seen.has(s.id)) {
        seen.add(s.id)
        queue.push(s)
      }
    }
  return true
}

/** The nearest node whose drop zone holds the world point `p` at zoom `k`, or undefined over empty space. */
export function dropTarget(
  nodes: readonly NodeLayout[],
  p: { x: number; y: number },
  k: number,
): NodeLayout | undefined {
  let best: NodeLayout | undefined
  let bestD = DROP / k
  for (const n of nodes) {
    const d = Math.hypot(n.x - p.x, n.y - p.y)
    if (d <= bestD) {
      best = n
      bestD = d
    }
  }
  return best
}

/** Which end of an edge is dragged: its start (the predecessor) or its end (the successor). */
export type EdgeEnd = 'start' | 'end'

/** Width, in world units, of the invisible stroke that makes an arrow selectable: 44 screen px at any zoom. */
export const edgeHitWidth = (k: number): number => 44 / k

/** Whether the dragged end of `edge` may be dropped on `targetId`: the link it would make has to be a valid new one. */
export function canRewire(model: TreeModel, edge: Edge, end: EdgeEnd, targetId: string): boolean {
  return end === 'end' ? canConnect(model, edge.predecessorId, targetId) : canConnect(model, targetId, edge.successorId)
}

/** The two requests of moving one end of `edge` to `targetId` (add the new edge, then remove the old one). */
export function rewirePlan(edge: Edge, end: EdgeEnd, targetId: string): { add: Edge; remove: Edge } | undefined {
  const add: Edge =
    end === 'end'
      ? { predecessorId: edge.predecessorId, successorId: targetId }
      : { predecessorId: targetId, successorId: edge.successorId }
  return add.predecessorId === edge.predecessorId && add.successorId === edge.successorId
    ? undefined
    : { add, remove: edge }
}

/** Where the two drag handles of a selected arrow sit: just inside its ends, `inset` screen px from them. */
export function handlePoints(seg: Seg, k: number, inset = 14): Record<EdgeEnd, Point> {
  const [x1, y1, x2, y2] = seg
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const d = Math.min(inset / k, len / 3)
  const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len]
  return { start: { x: x1 + ux * d, y: y1 + uy * d }, end: { x: x2 - ux * d, y: y2 - uy * d } }
}
