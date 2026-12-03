import { boxesHit, distPtSeg, hopsOver, laneShift, segHitsRect, type Box, type Point, type Seg } from './geometry'
import type { TreeModel } from './model'
import type { BranchColor, TreeItem } from './queries'

/*
 * Radial map layout (docs/design/prototypes/tree-radial.md, prototype v6). Pure and deterministic: no DOM, no physics.
 * Inside a branch everything sits on a grid in abstract coordinates, `a` along the ray (outward) and `c` across it;
 * a branch is turned to one of four world axes and the branches are packed around the root.
 */

// ---------------------------------------------------------------- output

export type NodeState = 'done' | 'active' | 'startable' | 'locked' | 'archived'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface RootLayout {
  item: TreeItem
  x: number
  y: number
}

/** The name pill of a branch (the only thing drawn for it besides its content). */
export interface BranchLayout {
  item: TreeItem
  color: BranchColor
  x: number
  y: number
  /** Pill width at zoom 1 (the renderer keeps pills constant on screen). */
  width: number
}

export interface FrameLayout {
  item: TreeItem
  branchId: string
  /** 1 for a group directly under a branch. */
  depth: number
  rect: Rect
  /** The caption pill straddles the top edge of the frame. */
  caption: { x: number; y: number; width: number }
}

export interface NodeLayout {
  item: TreeItem
  branchId: string
  x: number
  y: number
  state: NodeState
  /** The full name in one or two lines of about ten characters. */
  lines: string[]
}

/** Plain line without arrow: root to branch pill, pill to its first-level content. */
export interface StructureLine {
  fromId: string
  toId: string
  seg: Seg
}

/** Arrow from the predecessor to the successor; `seg` ends at the successor. */
export interface DependencyLine {
  predecessorId: string
  successorId: string
  seg: Seg
  /** Across groups or branches: dashed, neutral colour, hops over what it crosses. */
  cross: boolean
  /** Inside one group and the predecessor is not done yet: dotted. */
  dotted: boolean
  /** Centres of the 8 px semicircles (cross lines only). */
  hops: Point[]
}

/** What the layout could not avoid. Each entry is a readable message. */
export interface CollisionReport {
  nodeOnEdge: string[]
  labelOnNode: string[]
  lineThroughFrame: string[]
  /** An item inside a frame it does not belong to, or two non-nested frames overlapping. Always empty by construction. */
  containment: string[]
  /** Ids of the nodes named in `nodeOnEdge` and `labelOnNode` (the `?debug` rings). */
  involved: string[]
}

export interface RadialLayout {
  root: RootLayout | undefined
  branches: BranchLayout[]
  frames: FrameLayout[]
  nodes: NodeLayout[]
  structure: StructureLine[]
  dependencies: DependencyLine[]
  collisions: CollisionReport
}

// ---------------------------------------------------------------- constants

/** P node pitch, PAD frame padding, CAPX extra padding on the caption side, GAP between blocks,
 *  MAXC / MAXB row width limit inside a group frame / at the first level of a branch,
 *  ROW nodes per folded column, FOLD longest chain that stays straight. */
const L = { P: 84, PAD: 14, CAPX: 8, GAP: 12, MAXC: 480, MAXB: 1100, ROW: 4, FOLD: 6 }
const ROOT_R = 28
const NODE_HIT = 17
const ACTIVE_HIT = 22
const ANGLES = 24
const MAX_PERMUTED_BRANCHES = 5

type Kind = 'root' | 'branch' | 'group' | 'node'

interface Block {
  it: Item
  A: number
  C: number
}

interface Row {
  items: Block[]
  A: number
  C: number
}

/** Working copy of a tree item; the layout passes write their results into it. */
interface Item {
  item: TreeItem
  kind: Kind
  parent: Item | undefined
  /** Layout parent: the first predecessor in the same group, else the group. */
  lp: Item | undefined
  kids: Item[]
  branch: Item | undefined
  state: NodeState | undefined
  lines: string[]
  level: number
  fold: Item[] | undefined
  tA: number
  tC: number
  ua: number
  uc: number
  fA: number
  fC: number
  cA: number
  cC: number
  offA: number
  offC: number
  pa: number
  fa0: number
  fc0: number
  fa1: number
  fc1: number
  rows: Row[]
  x: number
  y: number
  cx: number
  cy: number
  rect: Box
  bb: Box
}

interface Conn {
  t: 'struct' | 'chain' | 'cross'
  a: Item
  b: Item
  s: Seg
}

interface Ori {
  horiz: boolean
  flipA: boolean
}
// the four orientations of the growth axis: east, south, west, north
const ORI: Ori[] = [
  { horiz: true, flipA: false },
  { horiz: false, flipA: false },
  { horiz: true, flipA: true },
  { horiz: false, flipA: true },
]

interface Strat {
  /** Child order: 0 creation, 1 nodes first, 2 frames first, 3 small first, 4 large first. */
  ord: number
  /** Row width as a factor of the limit. */
  w: number
}
const COMBOS: Strat[] = [1, 0.7].flatMap((w) => [0, 1, 2, 3, 4].map((ord) => ({ ord, w })))

interface Fit {
  sc: number
  cb: Strat
  A: number
  C: number
  pa: number
}

interface Placement {
  score: number
  oi: number
  bx: number
  by: number
  r: Box
  seg: Seg
  bi: number
  cx: number
  cy: number
}

const ZERO_BOX: Box = [0, 0, 0, 0]

// ---------------------------------------------------------------- small helpers

/** A name has at most 20 characters; on the map it wraps into at most two lines of about ten. Counts code points. */
export function wrapName(title: string): string[] {
  const t = Array.from(title.trim())
  const join = (from: number, to?: number) => t.slice(from, to).join('')
  if (t.length <= 12) return [join(0)]
  let best: { m: number; a: string; b: string } | undefined
  for (let i = 1; i < t.length - 1; i++) {
    if (t[i] !== ' ') continue
    const m = Math.max(i, t.length - i - 1)
    if (m <= 14 && (!best || m < best.m)) best = { m, a: join(0, i), b: join(i + 1) }
  }
  if (best) return [best.a, best.b]
  if (t.length <= 15) return [join(0)]
  const h = Math.ceil(t.length / 2)
  return [join(0, h), join(h)]
}

const captionWidth = (i: Item) => i.item.title.length * 6.6 + 16
const isFrame = (i: Item) => i.kind === 'group' || i.kind === 'branch'
const hitRadius = (n: Item) => (n.state === 'active' ? ACTIVE_HIT : NODE_HIT)
/** Radius at which connectors stop at an item. */
const trimRadius = (i: Item) => (i.kind === 'root' ? ROOT_R : isFrame(i) ? 0 : i.state === 'active' ? 23 : 18)

const oriFor = (th: number) => {
  const co = Math.cos(th)
  const si = Math.sin(th)
  return Math.abs(co) >= Math.abs(si) ? (co >= 0 ? 0 : 2) : si >= 0 ? 1 : 3
}
const angDiff = (a: number, b: number) => {
  const d = Math.abs(a - b) % (2 * Math.PI)
  return d > Math.PI ? 2 * Math.PI - d : d
}
/** Abstract (a along, c across) to world, for a block of abstract length A whose top-left world corner is (bx, by). */
const toWorld = (o: Ori, A: number, bx: number, by: number, a: number, c: number): [number, number] =>
  o.horiz ? [bx + (o.flipA ? A - a : a), by + c] : [bx + c, by + (o.flipA ? A - a : a)]

function trimmed(a: Item, b: Item, ar: number, br: number): Seg {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l = Math.hypot(dx, dy) || 1
  const ux = dx / l
  const uy = dy / l
  return [a.x + ux * ar, a.y + uy * ar, b.x - ux * br, b.y - uy * br]
}

const rectOf = (b: Box): Rect => ({ x: b[0], y: b[1], width: b[2] - b[0], height: b[3] - b[1] })

// ---------------------------------------------------------------- working items

interface Work {
  root: Item
  branches: Item[]
  /** Every item below the root, in creation order per parent, depth first. */
  all: Item[]
  /** Dependency edges between nodes: predecessor, successor. */
  deps: [Item, Item][]
}

function makeItem(item: TreeItem, kind: Kind, parent: Item | undefined): Item {
  return {
    item,
    kind,
    parent,
    lp: undefined,
    kids: [],
    branch: undefined,
    state: undefined,
    lines: kind === 'node' ? wrapName(item.title) : [],
    level: 0,
    fold: undefined,
    tA: 0,
    tC: 0,
    ua: 0,
    uc: 0,
    fA: 0,
    fC: 0,
    cA: 0,
    cC: 0,
    offA: 0,
    offC: 0,
    pa: 0,
    fa0: 0,
    fc0: 0,
    fa1: 0,
    fc1: 0,
    rows: [],
    x: 0,
    y: 0,
    cx: 0,
    cy: 0,
    rect: ZERO_BOX,
    bb: ZERO_BOX,
  }
}

function buildWork(model: TreeModel, rootItem: TreeItem): Work {
  const root = makeItem(rootItem, 'root', undefined)
  const byId = new Map<string, Item>([[rootItem.id, root]])
  const all: Item[] = []
  const walk = (parent: Item) => {
    for (const c of model.children(parent.item)) {
      if (parent.kind === 'root' && c.kind !== 'group') continue
      const kind: Kind = parent.kind === 'root' ? 'branch' : c.kind === 'group' ? 'group' : 'node'
      const it = makeItem(c, kind, parent)
      it.branch = kind === 'branch' ? it : parent.branch
      byId.set(c.id, it)
      all.push(it)
      walk(it)
    }
  }
  walk(root)
  const deps: [Item, Item][] = []
  for (const it of all) {
    if (it.kind !== 'node') continue
    const preds = model.predecessors(it.item)
    const same = preds.find((p) => p.kind === 'node' && p.parentId === it.item.parentId)
    if (same) byId.get(it.item.id)!.lp = byId.get(same.id)
    it.state = stateOf(it.item, preds)
    for (const s of model.successors(it.item)) deps.push([it, byId.get(s.id)!])
  }
  // layout children, creation order inside each group
  for (const it of all) {
    const lp = it.lp ?? it.parent
    it.lp = lp
    lp?.kids.push(it)
  }
  return { root, branches: root.kids, all, deps }
}

function stateOf(node: TreeItem, preds: TreeItem[]): NodeState {
  if (node.status === 'done' || node.status === 'active' || node.status === 'archived') return node.status
  return preds.some((p) => p.status !== 'done') ? 'locked' : 'startable'
}

// ---------------------------------------------------------------- connectors and collisions

/**
 * All connectors as straight segments trimmed at the items. Structure: root to branch pill, pill to its first-level
 * content (a line to a frame is dropped when it would run through another frame or a node). Dependencies: every edge
 * between two visible nodes. Nothing is drawn from a group to its members: the frame shows membership.
 * `local`: one branch evaluated alone (no root line).
 */
function buildConns(w: Work, vis: Item[], local: boolean): Conn[] {
  const shown = new Set(vis)
  const E: Conn[] = []
  for (const i of vis) {
    if (i.kind === 'root') continue
    if (i.kind === 'branch') {
      if (!local) E.push({ t: 'struct', a: w.root, b: i, s: ZERO_SEG })
      continue
    }
    if (i.lp?.kind === 'branch') E.push({ t: 'struct', a: i.lp, b: i, s: ZERO_SEG })
  }
  for (const [a, b] of w.deps)
    if (shown.has(a) && shown.has(b)) E.push({ t: a.parent === b.parent ? 'chain' : 'cross', a, b, s: ZERO_SEG })
  for (const e of E)
    e.s =
      e.t === 'struct'
        ? trimmed(e.a, e.b, trimRadius(e.a), trimRadius(e.b) + 2)
        : trimmed(e.a, e.b, trimRadius(e.a) + 2, trimRadius(e.b) + (e.t === 'cross' ? 5 : 3))
  const frames = vis.filter((i) => i.kind === 'group')
  const nodes = vis.filter((i) => i.kind === 'node')
  return E.filter(
    (e) =>
      e.t !== 'struct' ||
      e.b.kind !== 'group' ||
      (!frames.some((g) => g !== e.b && segHitsRect(e.s, g.rect, -2)) &&
        !nodes.some((n) => distPtSeg(n.x, n.y, e.s) < 22)),
  )
}
const ZERO_SEG: Seg = [0, 0, 0, 0]

function labelBox(n: Item): Box {
  const extra = 16 + (n.state === 'active' ? 5 : 0)
  const w = Math.max(...n.lines.map((s) => s.length)) * 6.4 + 6
  const h = n.lines.length * 13 + 2
  return [n.x - w / 2, n.y + extra + 3, n.x + w / 2, n.y + extra + 3 + h]
}

/** A node body or its label on a connector it does not belong to; a label on another node; a structure line through a foreign frame. */
function collide(vis: Item[], E: Conn[]): Omit<CollisionReport, 'containment'> {
  const involved = new Set<string>()
  const nodes = vis.filter((i) => i.kind === 'node')
  const nodeOnEdge: string[] = []
  const labelOnNode: string[] = []
  const lineThroughFrame: string[] = []
  for (const n of nodes) {
    const lb = labelBox(n)
    for (const e of E) {
      if (e.a === n || e.b === n) continue
      const name = `${e.a.item.title} -> ${e.b.item.title}`
      if (distPtSeg(n.x, n.y, e.s) < hitRadius(n) + 1) {
        nodeOnEdge.push(`${n.item.title} is on the line ${name}`)
        involved.add(n.item.id)
      } else if (segHitsRect(e.s, lb, 0)) {
        nodeOnEdge.push(`label of ${n.item.title} is on the line ${name}`)
        involved.add(n.item.id)
      }
    }
    for (const m of nodes) {
      if (m === n) continue
      const r = hitRadius(m)
      if (boxesHit(lb, [m.x - r, m.y - r, m.x + r, m.y + r])) {
        labelOnNode.push(`label of ${n.item.title} covers ${m.item.title}`)
        involved.add(n.item.id).add(m.item.id)
      }
    }
  }
  const frames = vis.filter((i) => i.kind === 'group')
  for (const e of E) {
    if (e.t !== 'struct') continue
    for (const g of frames)
      if (g !== e.b && segHitsRect(e.s, g.rect, -2))
        lineThroughFrame.push(`line ${e.a.item.title} -> ${e.b.item.title} crosses frame ${g.item.title}`)
  }
  return { nodeOnEdge, labelOnNode, lineThroughFrame, involved: [...involved] }
}

/** Every item lies inside its own ancestors' frames and outside every other frame. */
function containment(vis: Item[]): string[] {
  const out: string[] = []
  const items = vis.filter((i) => i.kind !== 'root')
  const groups = items.filter((i) => i.kind === 'group')
  const isAncestor = (x: Item, g: Item) => {
    for (let p = x.parent; p; p = p.parent) if (p === g) return true
    return false
  }
  for (const x of items)
    for (const g of groups) {
      if (x === g || isAncestor(x, g) || isAncestor(g, x)) continue
      if (x.kind === 'node') {
        if (x.x > g.rect[0] && x.x < g.rect[2] && x.y > g.rect[1] && x.y < g.rect[3])
          out.push(`${x.item.title} lies inside the frame of ${g.item.title}`)
      } else if (x.kind === 'group' && boxesHit(x.rect, g.rect, -2))
        out.push(`frame ${x.item.title} overlaps frame ${g.item.title}`)
    }
  return out
}

// ---------------------------------------------------------------- the layout

function computeLayout(model: TreeModel, rootItem: TreeItem, branchFilter: string | null): RadialLayout {
  const w = buildWork(model, rootItem)
  const P = L.P
  let O: Ori = ORI[0]!
  let STRAT: Strat = COMBOS[0]!

  // a pure chain of more than FOLD nodes that ends in a leaf is folded: columns of ROW nodes, alternating outward / inward
  const foldRun = (n: Item): Item[] | undefined => {
    const lpn = n.lp!
    if (lpn.kind === 'node' && lpn.kids.length === 1) return undefined
    const run = [n]
    let x = n
    while (x.kids.length === 1 && x.kids[0]!.kind === 'node') {
      x = x.kids[0]!
      run.push(x)
    }
    return run.length > L.FOLD && x.kids.length === 0 ? run : undefined
  }

  // --- measure and place in abstract coordinates ---
  const measureTree = (n: Item) => {
    n.fold = foldRun(n)
    if (n.fold) {
      n.tA = Math.min(L.ROW, n.fold.length) * P
      n.tC = Math.ceil(n.fold.length / L.ROW) * P
      return
    }
    if (!n.kids.length) {
      n.tA = P
      n.tC = P
      return
    }
    n.kids.forEach(measureTree)
    n.tC = n.kids.reduce((s, c) => s + c.tC, 0)
    n.tA = P + Math.max(...n.kids.map((c) => c.tA))
  }
  const placeTree = (n: Item, a: number, c: number) => {
    if (n.fold) {
      n.fold.forEach((x, i) => {
        const col = Math.floor(i / L.ROW)
        const pos = i % L.ROW
        x.ua = a + (col % 2 === 0 ? pos : L.ROW - 1 - pos) * P + P / 2
        x.uc = c + col * P + P / 2
      })
      return
    }
    let cc = c
    for (const ch of n.kids) {
      placeTree(ch, a + P, cc)
      cc += ch.tC
    }
    n.ua = a + P / 2
    n.uc = n.kids.length ? (n.kids[0]!.uc + n.kids[n.kids.length - 1]!.uc) / 2 : c + P / 2
  }
  const measureFrame = (g: Item, level: number) => {
    g.level = level
    const blocks: Block[] = g.kids.map((c) => {
      if (c.kind === 'group') {
        measureFrame(c, level + 1)
        return { it: c, A: c.fA, C: c.fC }
      }
      measureTree(c)
      return { it: c, A: c.tA, C: c.tC }
    })
    const isGroup = (b: Block) => (b.it.kind === 'group' ? 1 : 0)
    if (STRAT.ord === 1) blocks.sort((x, y) => isGroup(x) - isGroup(y))
    else if (STRAT.ord === 2) blocks.sort((x, y) => isGroup(y) - isGroup(x))
    else if (STRAT.ord === 3) blocks.sort((x, y) => x.A * x.C - y.A * y.C)
    else if (STRAT.ord === 4) blocks.sort((x, y) => y.A * y.C - x.A * x.C)
    const lim = (g.kind === 'branch' ? L.MAXB : L.MAXC) * STRAT.w
    const rows: Row[] = []
    let cur: Row | undefined
    for (const b of blocks) {
      if (!cur || (cur.items.length && cur.C + L.GAP + b.C > lim)) {
        cur = { items: [], A: 0, C: 0 }
        rows.push(cur)
      }
      cur.C += (cur.items.length ? L.GAP : 0) + b.C
      cur.A = Math.max(cur.A, b.A)
      cur.items.push(b)
    }
    g.rows = rows
    g.cA = rows.reduce((s, r) => s + r.A, 0) + L.GAP * Math.max(0, rows.length - 1)
    g.cC = Math.max(0, ...rows.map((r) => r.C))
    if (g.kind === 'branch') {
      // no frame around a branch: its pill sits at the inner end, the content follows
      const pa = O.horiz ? captionWidth(g) + 20 : 36
      g.pa = pa
      g.fA = pa + g.cA
      g.fC = Math.max(g.cC, O.horiz ? 26 : captionWidth(g) + 8)
      g.offA = pa
      g.offC = (g.fC - g.cC) / 2
      return
    }
    let aLo = L.PAD
    let aHi = L.PAD
    let cLo = L.PAD
    const cHi = L.PAD
    if (O.horiz) cLo += L.CAPX
    else if (O.flipA) aHi += L.CAPX
    else aLo += L.CAPX // the caption sits on the world top edge
    let fA = g.cA + aLo + aHi
    let fC = g.cC + cLo + cHi
    let offA = aLo
    let offC = cLo
    const minW = captionWidth(g) + 20 // the caption must fit the world width
    if (O.horiz) {
      if (fA < minW) {
        offA += (minW - fA) / 2
        fA = minW
      }
    } else if (fC < minW) {
      offC += (minW - fC) / 2
      fC = minW
    }
    g.fA = fA
    g.fC = fC
    g.offA = offA
    g.offC = offC
  }
  const placeFrame = (g: Item, a: number, c: number) => {
    g.fa0 = a
    g.fc0 = c
    g.fa1 = a + g.fA
    g.fc1 = c + g.fC
    let ra = a + g.offA
    for (const r of g.rows) {
      let rc = c + g.offC + (g.cC - r.C) / 2
      for (const b of r.items) {
        if (b.it.kind === 'group') placeFrame(b.it, ra, rc)
        else placeTree(b.it, ra, rc)
        rc += b.C + L.GAP
      }
      ra += r.A + L.GAP
    }
  }

  // abstract -> world for one branch whose block has its top-left corner at (bx, by) in the current orientation O
  const mapBranch = (b: Item, bx: number, by: number) => {
    const A = b.fA
    const W = O.horiz ? b.fA : b.fC
    const H = O.horiz ? b.fC : b.fA
    const mp = (a: number, c: number) => toWorld(O, A, bx, by, a, c)
    const visit = (x: Item) => {
      if (x.kind === 'branch') {
        const g = mp(x.pa / 2, x.fC / 2)
        x.x = x.cx = g[0]
        x.y = x.cy = g[1]
        x.bb = [bx - 10, by - 18, bx + W + 10, by + H + 10]
      } else if (x.kind === 'group') {
        const p = mp(x.fa0, x.fc0)
        const q = mp(x.fa1, x.fc1)
        x.rect = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])]
        const g = mp(x.fa0, (x.fc0 + x.fc1) / 2)
        x.x = g[0]
        x.y = g[1]
        x.cx = x.rect[0] + 10 + captionWidth(x) / 2
        x.cy = x.rect[1]
        x.bb = [x.rect[0] - 6, x.rect[1] - 14, x.rect[2] + 6, x.rect[3] + 6]
      } else {
        const p = mp(x.ua, x.uc)
        x.x = x.cx = p[0]
        x.y = x.cy = p[1]
      }
      x.kids.forEach(visit)
    }
    visit(b)
  }

  // --- branches: a pill plus its content block, no frame ---
  const brs = w.branches.filter((b) => !branchFilter || b.item.id === branchFilter) // the filter hides the others
  const nb = brs.length
  const members = new Map(brs.map((b) => [b, w.all.filter((i) => i.branch === b)]))
  const size = (b: Item) => members.get(b)!.length - 1 // the branch itself is a member
  const wts = brs.map((b) => Math.max(3, size(b)))
  const tot = wts.reduce((a, b) => a + b, 0)
  const order = brs.map((_, i) => i).sort((x, y) => wts[y]! - wts[x]! || x - y) // placement order: largest first
  // cross-branch dependency edges count towards adjacency
  const bIndex = new Map(brs.map((b, i) => [b, i]))
  const linkW = brs.map(() => brs.map(() => 0))
  for (const [a, b] of w.deps) {
    const i = bIndex.get(a.branch!)
    const j = bIndex.get(b.branch!)
    if (i === undefined || j === undefined || i === j) continue
    linkW[i]![j]!++
    linkW[j]![i]!++
  }

  // For every branch and orientation try the child orders and row widths, lay the branch out locally, count collisions
  // and keep the best combination; a small size term prefers compact blocks.
  const fits: Fit[][] = brs.map((b) =>
    ORI.map((o) => {
      O = o
      let best: Fit | undefined
      for (const cb of COMBOS) {
        STRAT = cb
        measureFrame(b, 1)
        placeFrame(b, 0, 0)
        mapBranch(b, 0, 0)
        const vis = members.get(b)!
        const rep = collide(vis, buildConns(w, vis, true))
        const sc =
          100 * (rep.nodeOnEdge.length + rep.labelOnNode.length) +
          40 * rep.lineThroughFrame.length +
          0.02 * (b.fA + b.fC)
        if (!best || sc < best.sc) best = { sc, cb, A: b.fA, C: b.fC, pa: b.pa }
      }
      return best!
    }),
  )

  // natural angle of every branch for a circular order (sectors proportional to size)
  const natOf = (pi: number[]) => {
    const a: number[] = []
    let acc = 0
    for (const bi of pi) {
      a[bi] = -Math.PI / 2 + (2 * Math.PI * (acc + wts[bi]! / 2)) / tot
      acc += wts[bi]!
    }
    return a
  }
  // one greedy placement run for a circular order; total = sum of branch scores plus a compactness term
  const run = (pi: number[]) => {
    const nat = natOf(pi)
    const placed: Placement[] = []
    const res: Placement[] = []
    let total = 0
    for (const bi of order) {
      const fit = fits[bi]!
      let best: Placement | undefined
      for (let k = 0; k < ANGLES; k++) {
        const th = nat[bi]! + (k * 2 * Math.PI) / ANGLES
        const oi = oriFor(th)
        const o = ORI[oi]!
        const s = fit[oi]!
        const W = o.horiz ? s.A : s.C
        const H = o.horiz ? s.C : s.A
        const co = Math.cos(th)
        const si = Math.sin(th)
        const pen = (80 * angDiff(th, nat[bi]!)) / Math.PI
        for (let t = 40; t < 2600; t += 16) {
          if (best && t + pen >= best.score) break
          const bx = t * co - W / 2
          const by = t * si - H / 2
          // hot loop: plain numbers, no allocation until a spot is free
          const x1 = bx + W
          const y1 = by + H
          const ox = Math.max(bx, Math.min(0, x1))
          const oy = Math.max(by, Math.min(0, y1))
          if (ox * ox + oy * oy < 64 * 64) continue
          let blocked = false
          for (const p of placed)
            if (bx < p.r[2] + 26 && x1 > p.r[0] - 26 && by < p.r[3] + 26 && y1 > p.r[1] - 26) {
              blocked = true
              break
            }
          if (blocked) continue
          const r: Box = [bx, by, x1, y1]
          const g = toWorld(o, s.A, bx, by, s.pa / 2, s.C / 2)
          const seg: Seg = [0, 0, g[0], g[1]]
          // crossings are penalties, not vetoes (a hard rule leaves late branches nowhere to go)
          let cross = 0
          for (const p of placed) cross += (segHitsRect(p.seg, r, 6) ? 1 : 0) + (segHitsRect(seg, p.r, 6) ? 1 : 0)
          const cx0 = bx + W / 2
          const cy0 = by + H / 2
          let lk = 0 // linked branches should be close, and the straight link should not cross a third block
          for (const p of placed) {
            const lw = linkW[bi]![p.bi]!
            if (!lw) continue
            lk += lw * 0.12 * Math.hypot(cx0 - p.cx, cy0 - p.cy)
            const ls: Seg = [cx0, cy0, p.cx, p.cy]
            for (const q of placed) if (q !== p && segHitsRect(ls, q.r, 0)) lk += lw * 220
          }
          const sc = t + pen + cross * 260 + lk
          if (!best || sc < best.score) best = { score: sc, oi, bx, by, r, seg, bi, cx: cx0, cy: cy0 }
          break
        }
      }
      if (!best) {
        // nothing free within reach: park it far out along its natural direction
        const th = nat[bi]!
        const oi = oriFor(th)
        const o = ORI[oi]!
        const s = fit[oi]!
        const t = 3000
        const W = o.horiz ? s.A : s.C
        const H = o.horiz ? s.C : s.A
        const bx = t * Math.cos(th) - W / 2
        const by = t * Math.sin(th) - H / 2
        const g = toWorld(o, s.A, bx, by, s.pa / 2, s.C / 2)
        best = {
          score: t + 2000,
          oi,
          bx,
          by,
          r: [bx, by, bx + W, by + H],
          seg: [0, 0, g[0], g[1]],
          bi,
          cx: bx + W / 2,
          cy: by + H / 2,
        }
      }
      placed.push(best)
      res[bi] = best
      total += best.score
    }
    if (placed.length) {
      const x0 = Math.min(...placed.map((p) => p.r[0]))
      const y0 = Math.min(...placed.map((p) => p.r[1]))
      const x1 = Math.max(...placed.map((p) => p.r[2]))
      const y1 = Math.max(...placed.map((p) => p.r[3]))
      total += 0.4 * Math.max(x1 - x0, y1 - y0)
    }
    return { total, res }
  }

  // candidate circular orders: all permutations up to MAX_PERMUTED_BRANCHES, else creation order and a link-adjacency
  // order, each in both directions and every rotation
  const idx = brs.map((_, i) => i)
  const perms = (a: number[]): number[][] =>
    a.length < 2 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]))
  let cands: number[][]
  if (nb <= MAX_PERMUTED_BRANCHES) cands = perms(idx)
  else {
    const sumW = (i: number) => linkW[i]!.reduce((s, v) => s + v, 0)
    const adj: number[] = []
    const left = new Set(idx)
    let cur = idx.slice().sort((x, y) => sumW(y) - sumW(x) || x - y)[0]!
    for (;;) {
      adj.push(cur)
      left.delete(cur)
      if (!left.size) break
      const from = cur
      cur = [...left].sort((x, y) => linkW[from]![y]! - linkW[from]![x]! || x - y)[0]!
    }
    cands = []
    for (const base of [idx, adj])
      for (const bb of [base, base.slice().reverse()])
        for (let r = 0; r < nb; r++) cands.push([...bb.slice(r), ...bb.slice(0, r)])
  }
  let bestRun: { total: number; res: Placement[] } | undefined
  for (const pi of cands) {
    const r = run(pi)
    if (!bestRun || r.total < bestRun.total) bestRun = r
  }
  for (const bi of order) {
    const b = brs[bi]!
    const best = bestRun!.res[bi]!
    O = ORI[best.oi]!
    STRAT = fits[bi]![best.oi]!.cb
    measureFrame(b, 1)
    placeFrame(b, 0, 0)
    mapBranch(b, best.bx, best.by)
  }

  return assemble(w, brs, members)
}

// ---------------------------------------------------------------- output

function assemble(w: Work, brs: Item[], members: Map<Item, Item[]>): RadialLayout {
  const shown = brs.flatMap((b) => members.get(b)!)
  const vis = [w.root, ...shown]
  const E = buildConns(w, vis, false)
  const rank = { struct: 0, chain: 1, cross: 2 }
  E.sort((x, y) => rank[x.t] - rank[y.t]) // stable: structure first, dashed links last so they hop over everything
  const placed: Seg[] = []
  const structure: StructureLine[] = []
  const dependencies: DependencyLine[] = []
  for (const e of E) {
    const seg = laneShift(e.s, placed)
    if (e.t === 'struct') structure.push({ fromId: e.a.item.id, toId: e.b.item.id, seg })
    else
      dependencies.push({
        predecessorId: e.a.item.id,
        successorId: e.b.item.id,
        seg,
        cross: e.t === 'cross',
        dotted: e.t === 'chain' && e.a.state !== 'done',
        hops: e.t === 'cross' ? hopsOver(seg, placed) : [],
      })
    placed.push(seg)
  }

  const colorOf = (i: Item) => (i.branch!.item.color ?? i.item.effectiveColor) as BranchColor
  const branchId = (i: Item) => i.branch!.item.id
  return {
    root: { item: w.root.item, x: 0, y: 0 },
    branches: brs.map((b) => ({ item: b.item, color: colorOf(b), x: b.x, y: b.y, width: captionWidth(b) })),
    frames: shown
      .filter((i) => i.kind === 'group')
      .sort((a, b) => a.level - b.level)
      .map((g) => ({
        item: g.item,
        branchId: branchId(g),
        depth: g.level - 1,
        rect: rectOf(g.rect),
        caption: { x: g.cx, y: g.cy, width: captionWidth(g) },
      })),
    nodes: shown
      .filter((i) => i.kind === 'node')
      .map((n) => ({ item: n.item, branchId: branchId(n), x: n.x, y: n.y, state: n.state!, lines: n.lines })),
    structure,
    dependencies,
    collisions: { ...collide(vis, E), containment: containment(vis) },
  }
}

// ---------------------------------------------------------------- entry point

const EMPTY: RadialLayout = {
  root: undefined,
  branches: [],
  frames: [],
  nodes: [],
  structure: [],
  dependencies: [],
  collisions: { nodeOnEdge: [], labelOnNode: [], lineThroughFrame: [], containment: [], involved: [] },
}

const cache = new WeakMap<TreeModel, Map<string | null, RadialLayout>>()

/** The radial map of a tree. `branchFilter` (a branch id or null) lays out that branch alone. Cached per model object. */
export function layoutRadial(model: TreeModel, branchFilter: string | null): RadialLayout {
  const known = cache.get(model)?.get(branchFilter)
  if (known) return known
  const layout = model.root ? computeLayout(model, model.root, branchFilter) : EMPTY
  const byFilter = cache.get(model) ?? new Map<string | null, RadialLayout>()
  byFilter.set(branchFilter, layout)
  cache.set(model, byFilter)
  return layout
}
