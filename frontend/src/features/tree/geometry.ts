/** [x0, y0, x1, y1] */
export type Box = readonly [number, number, number, number]
/** [x1, y1, x2, y2] */
export type Seg = readonly [number, number, number, number]
export interface Point {
  x: number
  y: number
}

/** Boxes overlap; a positive margin grows `a`'s reach, a negative one shrinks it. */
export const boxesHit = (a: Box, b: Box, margin = 0) =>
  a[0] < b[2] + margin && a[2] > b[0] - margin && a[1] < b[3] + margin && a[3] > b[1] - margin

/** The segment touches the box grown by `m` (slab clipping). */
export function segHitsRect(s: Seg, r: Box, m: number): boolean {
  const [x0, y0, x1, y1] = s
  const lx = r[0] - m
  const hx = r[2] + m
  const ly = r[1] - m
  const hy = r[3] + m
  if (Math.max(x0, x1) < lx || Math.min(x0, x1) > hx || Math.max(y0, y1) < ly || Math.min(y0, y1) > hy) return false
  let t0 = 0
  let t1 = 1
  const dx = x1 - x0
  if (dx !== 0) {
    const a = (lx - x0) / dx
    const b = (hx - x0) / dx
    t0 = Math.max(t0, Math.min(a, b))
    t1 = Math.min(t1, Math.max(a, b))
  }
  const dy = y1 - y0
  if (dy !== 0) {
    const a = (ly - y0) / dy
    const b = (hy - y0) / dy
    t0 = Math.max(t0, Math.min(a, b))
    t1 = Math.min(t1, Math.max(a, b))
  }
  return t0 <= t1
}

export function distPtSeg(px: number, py: number, s: Seg): number {
  const dx = s[2] - s[0]
  const dy = s[3] - s[1]
  const l2 = dx * dx + dy * dy || 1
  const t = Math.max(0, Math.min(1, ((px - s[0]) * dx + (py - s[1]) * dy) / l2))
  return Math.hypot(px - (s[0] + t * dx), py - (s[1] + t * dy))
}

/** Where `s` properly crosses `o`, as a fraction of `s`; null when it does not. */
export function crossAt(s: Seg, o: Seg): number | null {
  const [x1, y1, x2, y2] = s
  const [x3, y3, x4, y4] = o
  const d = (x2 - x1) * (y4 - y3) - (y2 - y1) * (x4 - x3)
  if (Math.abs(d) < 1e-9) return null
  const t = ((x3 - x1) * (y4 - y3) - (y3 - y1) * (x4 - x3)) / d
  const u = ((x3 - x1) * (y2 - y1) - (y3 - y1) * (x2 - x1)) / d
  return t > 0 && t < 1 && u > 0 && u < 1 ? t : null
}

/** Two segments that run along one line: parallel within about 3 degrees, within 3.5 px, overlapping by more than 6 px. */
export function lieOnTopOfEachOther(s: Seg, o: Seg): boolean {
  const dx = s[2] - s[0]
  const dy = s[3] - s[1]
  const l = Math.hypot(dx, dy) || 1
  const ux = dx / l
  const uy = dy / l
  const ex = o[2] - o[0]
  const ey = o[3] - o[1]
  const m = Math.hypot(ex, ey) || 1
  if (Math.abs((ux * ey) / m - (uy * ex) / m) > 0.06) return false
  if (Math.abs((o[0] - s[0]) * uy - (o[1] - s[1]) * ux) > 3.5) return false
  const t0 = (o[0] - s[0]) * ux + (o[1] - s[1]) * uy
  const t1 = (o[2] - s[0]) * ux + (o[3] - s[1]) * uy
  return Math.min(l, Math.max(t0, t1)) - Math.max(0, Math.min(t0, t1)) > 6
}

/** Moves a segment sideways into the first free lane (6, -6, 12, -12, 18, -18 px) when it lies on top of an earlier one. */
export function laneShift(s: Seg, placed: readonly Seg[]): Seg {
  if (!placed.some((o) => lieOnTopOfEachOther(s, o))) return s
  const dx = s[2] - s[0]
  const dy = s[3] - s[1]
  const l = Math.hypot(dx, dy) || 1
  const nx = -dy / l
  const ny = dx / l
  for (const k of [6, -6, 12, -12, 18, -18]) {
    const t: Seg = [s[0] + nx * k, s[1] + ny * k, s[2] + nx * k, s[3] + ny * k]
    if (!placed.some((o) => lieOnTopOfEachOther(t, o))) return t
  }
  return s
}

/** Hop radius and the distance from an end within which crossings are ignored. */
export const HOP_RADIUS = 8
const HOP_MARGIN = 34

/** Centres of the semicircles a segment makes over the segments it crosses (the later one hops). */
export function hopsOver(s: Seg, others: readonly Seg[]): Point[] {
  const len = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1
  const ux = (s[2] - s[0]) / len
  const uy = (s[3] - s[1]) / len
  const at: number[] = []
  for (const o of others) {
    const t = crossAt(s, o)
    if (t === null) continue
    const d = t * len
    if (d > HOP_MARGIN && d < len - HOP_MARGIN) at.push(d)
  }
  at.sort((a, b) => a - b)
  const hops: Point[] = []
  let last = -1e9
  for (const d of at) {
    if (d - last < 2 * HOP_RADIUS + 4) continue
    last = d
    hops.push({ x: s[0] + ux * d, y: s[1] + uy * d })
  }
  return hops
}
