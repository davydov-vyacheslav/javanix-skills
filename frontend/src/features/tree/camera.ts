import { ACTIVE_RING, CHAR_W, LINE_H, RING, ROOT_RING } from './declutter'
import type { RadialLayout } from './layout'

export interface Cam {
  x: number
  y: number
  k: number
}
export interface Size {
  w: number
  h: number
}
interface Point {
  x: number
  y: number
}

export const ZOOM_MIN = 0.12
export const ZOOM_MAX = 3
const FIT_MAX = 1.6
/** Room kept free at the top of the map for the list toggle and the breadcrumbs, and at the other sides. */
export const TOP = 64
export const EDGE = 8
/** The bottom sheet is as tall as its content, at most this share of the viewport height. */
const SHEET_MAX = 0.85
/** A revealed point keeps this far from the covered edges. */
const MARGIN = 50

export const clampZoom = (k: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, k))

/** The camera zoomed by `factor` (within the limits) around the screen point (cx, cy). */
export function zoomed(c: Cam, cx: number, cy: number, factor: number): Cam {
  const k = clampZoom(c.k * factor)
  const f = k / c.k
  return { k, x: cx - (cx - c.x) * f, y: cy - (cy - c.y) * f }
}

/** Screen height the sheet may cover at the bottom of the map, the worst case of its content. */
export const sheetCover = (viewportHeight: number) => viewportHeight * SHEET_MAX

/** A world rectangle plus the screen pixels that stay the same at any zoom (pills, labels, rings) around it. */
interface Extent {
  id: string
  x0: number
  y0: number
  x1: number
  y1: number
  left: number
  top: number
  right: number
  bottom: number
}

const spot = (id: string, x: number, y: number, left: number, top = left, right = left, bottom = top): Extent => ({
  id,
  x0: x,
  y0: y,
  x1: x,
  y1: y,
  left,
  top,
  right,
  bottom,
})

/** Everything the map draws, with its on-screen overhang: the label of a node is as wide as its text, whatever the zoom. */
function extents(layout: RadialLayout): Extent[] {
  const pill = (id: string, p: { x: number; y: number; width: number }) => spot(id, p.x, p.y, p.width / 2 + 4, 13)
  return [
    ...(layout.root ? [spot(layout.root.item.id, layout.root.x, layout.root.y, ROOT_RING + 8)] : []),
    ...layout.frames.map((f) => ({
      id: f.item.id,
      x0: f.rect.x,
      y0: f.rect.y,
      x1: f.rect.x + f.rect.width,
      y1: f.rect.y + f.rect.height,
      left: 1,
      top: 1,
      right: 1,
      bottom: 1,
    })),
    ...layout.frames.map((f) => pill(f.item.id, f.caption)),
    ...layout.branches.map((b) => pill(b.item.id, b)),
    ...layout.nodes.map((n) => {
      const ring = (n.state === 'active' ? ACTIVE_RING : RING) + 8
      const w = Math.max(...n.lines.map((l) => l.length)) * CHAR_W + 6
      return spot(
        n.item.id,
        n.x,
        n.y,
        Math.max(ring, w / 2),
        ring,
        Math.max(ring, w / 2),
        ring + 3 + n.lines.length * LINE_H + 2,
      )
    }),
  ]
}

/** The screen box of the extents at zoom `k`, with the camera at the origin. */
function screenBox(list: Extent[], k: number) {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const e of list) {
    x0 = Math.min(x0, e.x0 * k - e.left)
    y0 = Math.min(y0, e.y0 * k - e.top)
    x1 = Math.max(x1, e.x1 * k + e.right)
    y1 = Math.max(y1, e.y1 * k + e.bottom)
  }
  return { x0, y0, x1, y1 }
}

/**
 * The camera that shows the whole layout, pills and labels included, at the largest zoom that fits, centred in the
 * map. With `only` (item ids) it fits just those items, such as a branch and everything below it.
 */
export function fitCam(layout: RadialLayout, size: Size, only?: ReadonlySet<string>): Cam {
  const list = extents(layout).filter((e) => !only || only.has(e.id))
  if (list.length === 0) return { x: 0, y: 0, k: 1 }
  const aw = size.w - 2 * EDGE
  const ah = size.h - TOP - EDGE
  const fits = (k: number) => {
    const b = screenBox(list, k)
    return b.x1 - b.x0 <= aw && b.y1 - b.y0 <= ah
  }
  // the box only grows with the zoom, so the largest fitting zoom is found by bisection
  let lo = ZOOM_MIN
  let hi = FIT_MAX
  if (fits(hi)) lo = hi
  else
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2
      if (fits(mid)) lo = mid
      else hi = mid
    }
  const b = screenBox(list, lo)
  return {
    k: lo,
    x: EDGE + (aw - (b.x1 - b.x0)) / 2 - b.x0,
    y: TOP + (ah - (b.y1 - b.y0)) / 2 - b.y0,
  }
}

/** The camera that puts `p` in the middle of the free part of the map, at least as zoomed as the fit (and 0.8). */
export function centreCam(p: Point, fitK: number, size: Size, bottom: number): Cam {
  const k = clampZoom(Math.max(fitK, 0.8))
  return { k, x: size.w / 2 - p.x * k, y: TOP + (size.h - TOP - bottom) / 2 - p.y * k }
}

/** Pan the least that brings the world point `p` inside the free part of the map (`bottom` is covered). */
export function revealCam(c: Cam, p: Point, size: Size, bottom: number): Cam {
  const sx = c.x + p.x * c.k
  const sy = c.y + p.y * c.k
  const top = TOP + MARGIN
  const low = Math.max(top, size.h - bottom - MARGIN)
  const dx = sx < MARGIN ? MARGIN - sx : sx > size.w - MARGIN ? size.w - MARGIN - sx : 0
  const dy = sy < top ? top - sy : sy > low ? low - sy : 0
  return dx || dy ? { ...c, x: c.x + dx, y: c.y + dy } : c
}
