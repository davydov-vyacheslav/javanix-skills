import { boxesHit, type Box } from './geometry'
import type { RadialLayout } from './layout'

export const RING = 16
export const ACTIVE_RING = 22
export const ROOT_RING = 28
/** Estimated width of one label character and the height of one label line, in screen px. */
export const CHAR_W = 6.4
export const LINE_H = 13

/**
 * The ids whose label (node), name pill (branch) or caption (group) fits at zoom `k`: greedy by priority, a label is
 * kept only if it overlaps no node body and no label kept before it. The `forced` ids (selected, focused) are always
 * kept. Boxes are compared in screen pixels because labels and pills keep their size on screen.
 */
export function visibleLabels(layout: RadialLayout, k: number, forced: ReadonlySet<string>): Set<string> {
  const body = (id: string, x: number, y: number, ring: number) => {
    const r = (ring + 2) * k
    return { id, box: [x * k - r, y * k - r, x * k + r, y * k + r] as Box }
  }
  const bodies = [
    ...layout.nodes.map((n) => body(n.item.id, n.x, n.y, n.state === 'active' ? ACTIVE_RING : RING)),
    ...(layout.root ? [body(layout.root.item.id, layout.root.x, layout.root.y, ROOT_RING)] : []),
  ]

  const candidates = [
    ...layout.branches.map((b) => ({ id: b.item.id, rank: 1, box: pillBox(b.x, b.y, b.width, k) })),
    ...layout.frames.map((f) => ({
      id: f.item.id,
      rank: 3,
      box: pillBox(f.caption.x, f.caption.y, f.caption.width, k),
    })),
    ...layout.nodes.map((n) => {
      const w = Math.max(...n.lines.map((l) => l.length)) * CHAR_W + 6
      const top = n.y * k + (n.state === 'active' ? ACTIVE_RING : RING) * k + 3
      const box: Box = [n.x * k - w / 2, top, n.x * k + w / 2, top + n.lines.length * LINE_H + 2]
      const rank = { active: 2, startable: 4, done: 5, locked: 6, archived: 6 }[n.state]
      return { id: n.item.id, rank, box }
    }),
  ]
    .map((c) => ({ ...c, rank: forced.has(c.id) ? 0 : c.rank }))
    .sort((a, b) => a.rank - b.rank)

  const shown = new Set<string>()
  const placed: Box[] = []
  for (const c of candidates) {
    const free = !bodies.some((b) => b.id !== c.id && boxesHit(c.box, b.box)) && !placed.some((p) => boxesHit(c.box, p))
    if (c.rank === 0 || free) {
      shown.add(c.id)
      placed.push(c.box)
    }
  }
  return shown
}

function pillBox(x: number, y: number, width: number, k: number): Box {
  return [x * k - width / 2 - 2, y * k - 11, x * k + width / 2 + 2, y * k + 11]
}
