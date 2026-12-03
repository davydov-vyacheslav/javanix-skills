import { describe, expect, it } from 'vitest'
import { lieOnTopOfEachOther, type Seg } from './geometry'
import { layoutRadial, wrapName, type FrameLayout, type RadialLayout } from './layout'
import { demoTree, nestingTree, treeBuilder, worstTree } from './layoutFixtures'
import { buildModel } from './model'
import type { Tree } from './queries'

const sets: Record<string, () => Tree> = { demo: demoTree, nest: nestingTree, worst: worstTree }
/** Collision counts of the prototype (docs/design/prototypes/tree-radial.md), nodeOnEdge / lineThroughFrame. */
const limits: Record<string, [number, number]> = { demo: [1, 1], nest: [4, 3], worst: [8, 9] }

const layoutOf = (tree: Tree, filter: string | null = null) => layoutRadial(buildModel(tree), filter)
const inside = (f: FrameLayout, x: number, y: number) =>
  x > f.rect.x && x < f.rect.x + f.rect.width && y > f.rect.y && y < f.rect.y + f.rect.height
const frameOf = (l: RadialLayout, title: string) => l.frames.find((f) => f.item.title === title)!
const nodeOf = (l: RadialLayout, title: string) => l.nodes.find((n) => n.item.title === title)!
const idOf = (tree: Tree, title: string) => tree.items.find((i) => i.title === title)!.id
const allSegments = (l: RadialLayout): Seg[] => [...l.structure.map((s) => s.seg), ...l.dependencies.map((d) => d.seg)]

describe.each(Object.entries(sets))('%s set', (name, make) => {
  const tree = make()
  const l = layoutOf(tree)
  const byId = new Map(tree.items.map((i) => [i.id, i]))
  const ancestors = (id: string) => {
    const out = new Set<string>()
    for (let p = byId.get(id)?.parentId; p; p = byId.get(p)?.parentId) out.add(p)
    return out
  }

  it('has no containment violations and no more collisions than the prototype', () => {
    expect(l.collisions.containment).toEqual([])
    expect(l.collisions.nodeOnEdge.length).toBeLessThanOrEqual(limits[name]![0])
    expect(l.collisions.lineThroughFrame.length).toBeLessThanOrEqual(limits[name]![1])
    expect(l.collisions.labelOnNode).toEqual([])
  })

  it('shows every item once', () => {
    expect(l.nodes).toHaveLength(tree.items.filter((i) => i.kind === 'node').length)
    expect(l.frames).toHaveLength(tree.items.filter((i) => i.kind === 'group').length - 1 - l.branches.length)
    expect(l.branches.map((b) => b.item.title)).toEqual(
      tree.items.filter((i) => i.parentId === l.root!.item.id).map((i) => i.title),
    )
  })

  it('keeps in a frame only its descendants, and non-nested frames apart', () => {
    for (const f of l.frames) {
      for (const n of l.nodes)
        if (inside(f, n.x, n.y))
          expect(ancestors(n.item.id).has(f.item.id), `${n.item.title} in ${f.item.title}`).toBe(true)
      for (const g of l.frames) {
        if (g === f) continue
        const nested = ancestors(g.item.id).has(f.item.id) || ancestors(f.item.id).has(g.item.id)
        const overlap =
          f.rect.x < g.rect.x + g.rect.width &&
          g.rect.x < f.rect.x + f.rect.width &&
          f.rect.y < g.rect.y + g.rect.height &&
          g.rect.y < f.rect.y + f.rect.height
        if (!nested) expect(overlap, `${f.item.title} overlaps ${g.item.title}`).toBe(false)
      }
    }
  })

  it('draws a structure line to every first-level node without a same-level predecessor, and none from a group', () => {
    const branchIds = new Set(l.branches.map((b) => b.item.id))
    for (const s of l.structure) expect(branchIds.has(s.fromId) || s.fromId === l.root!.item.id).toBe(true)
    for (const n of l.nodes) {
      if (!branchIds.has(n.item.parentId!)) continue
      const chained = tree.edges.some(
        (e) =>
          e.successorId === n.item.id &&
          byId.get(e.predecessorId)!.kind === 'node' &&
          byId.get(e.predecessorId)!.parentId === n.item.parentId,
      )
      const lines = l.structure.filter((s) => s.toId === n.item.id)
      expect(lines, n.item.title).toHaveLength(chained ? 0 : 1)
    }
    for (const b of l.branches)
      expect(l.structure.some((s) => s.fromId === l.root!.item.id && s.toId === b.item.id)).toBe(true)
  })

  it('gives every dependency a direction and draws every edge between nodes once', () => {
    const nodeEdges = tree.edges.filter((e) => byId.get(e.predecessorId)!.kind === 'node')
    expect(l.dependencies).toHaveLength(nodeEdges.length)
    for (const d of l.dependencies) {
      const a = l.nodes.find((n) => n.item.id === d.predecessorId)!
      const b = l.nodes.find((n) => n.item.id === d.successorId)!
      const [x1, y1, x2, y2] = d.seg
      expect((x2 - x1) * (b.x - a.x) + (y2 - y1) * (b.y - a.y)).toBeGreaterThan(0)
      expect(d.cross).toBe(a.item.parentId !== b.item.parentId)
    }
  })

  it('moves parallel segments apart', () => {
    const segs = allSegments(l)
    let stacked = 0
    segs.forEach((s, i) => segs.slice(0, i).forEach((o) => (stacked += lieOnTopOfEachOther(s, o) ? 1 : 0)))
    expect(stacked).toBe(0)
  })

  it('is deterministic', () => {
    expect(layoutOf(make())).toEqual(l)
  })

  it('lays out a branch alone and drops the links that touch the hidden ones', () => {
    for (const b of l.branches) {
      const one = layoutOf(make(), b.item.id)
      expect(one.branches.map((x) => x.item.id)).toEqual([b.item.id])
      expect(one.nodes.every((n) => n.branchId === b.item.id)).toBe(true)
      expect(one.frames.every((f) => f.branchId === b.item.id)).toBe(true)
      const inBranch = new Set(one.nodes.map((n) => n.item.id))
      for (const d of one.dependencies) expect(inBranch.has(d.predecessorId) && inBranch.has(d.successorId)).toBe(true)
      expect(one.structure.filter((s) => s.fromId === one.root!.item.id)).toHaveLength(1)
      expect(one.collisions.containment).toEqual([])
    }
  })
})

describe('the owner examples', () => {
  const tree = demoTree()
  const l = layoutOf(tree)

  it('puts the Aikido chain in one frame, linked by three arrows and no structure lines', () => {
    const dans = ['1 dan', '2 dan', '3 dan', '4 dan']
    const frame = frameOf(l, 'Aikido')
    expect(frame.depth).toBe(1)
    for (const t of dans) expect(inside(frame, nodeOf(l, t).x, nodeOf(l, t).y)).toBe(true)
    const links = l.dependencies.filter((d) => dans.some((t) => idOf(tree, t) === d.successorId))
    expect(links).toHaveLength(3)
    expect(links.every((d) => !d.cross)).toBe(true)
    expect(l.structure.some((s) => dans.some((t) => idOf(tree, t) === s.toId))).toBe(false)
    expect(l.structure.some((s) => s.toId === frame.item.id)).toBe(true)
  })

  it('dots the arrow after a node that is not done and keeps it solid after a done one', () => {
    const into = (title: string) => l.dependencies.find((d) => d.successorId === idOf(tree, title))!
    expect(into('2 dan').dotted).toBe(false)
    expect(into('4 dan').dotted).toBe(true)
  })

  it('derives locked from the predecessors and keeps the other states', () => {
    expect(['1 dan', '3 dan', '4 dan', '5 km', 'Old idea', 'Diction'].map((t) => nodeOf(l, t).state)).toEqual([
      'done',
      'active',
      'locked',
      'done',
      'archived',
      'locked',
    ])
    expect(nodeOf(l, 'Plan a side project').state).toBe('done')
    expect(nodeOf(l, 'A1').state).toBe('active')
  })

  it('has a startable node when all predecessors are done', () => {
    const B = treeBuilder()
    const sport = B.branch('Sport', 'green')
    const [, two] = B.seg(sport, ['One', 'Two'], null, 'dt')
    expect(layoutOf(B.tree()).nodes.find((n) => n.item.id === two!.id)!.state).toBe('startable')
  })

  it('nests Running beside Aikido and 5 km to 42 km as a chain', () => {
    expect(frameOf(l, 'Running').depth).toBe(1)
    expect(
      l.dependencies.filter((d) => ['10 km', '21 km', '42 km'].some((t) => idOf(tree, t) === d.successorId)),
    ).toHaveLength(3)
  })

  it('nests Languages, English and Spanish and keeps Diction directly under the branch with a line', () => {
    const lang = frameOf(l, 'Languages')
    const eng = frameOf(l, 'English')
    const esp = frameOf(l, 'Spanish')
    expect([lang.depth, eng.depth, esp.depth]).toEqual([1, 2, 2])
    for (const f of [eng, esp]) {
      expect(f.rect.x).toBeGreaterThanOrEqual(lang.rect.x)
      expect(f.rect.y).toBeGreaterThanOrEqual(lang.rect.y)
      expect(f.rect.x + f.rect.width).toBeLessThanOrEqual(lang.rect.x + lang.rect.width)
      expect(f.rect.y + f.rect.height).toBeLessThanOrEqual(lang.rect.y + lang.rect.height)
    }
    expect(inside(esp, nodeOf(l, 'A1').x, nodeOf(l, 'A1').y)).toBe(true)
    expect(l.frames.some((f) => inside(f, nodeOf(l, 'Diction').x, nodeOf(l, 'Diction').y))).toBe(false)
    expect(l.structure.filter((s) => s.toId === idOf(tree, 'Diction'))).toEqual([
      expect.objectContaining({ fromId: idOf(tree, 'Soft skills') }),
    ])
  })

  it('draws the cross-branch links dashed', () => {
    const cross = l.dependencies.filter((d) => d.cross)
    expect(cross.map((d) => d.successorId).sort()).toEqual([idOf(tree, 'Diction'), idOf(tree, 'Professional')].sort())
  })
})

describe('folding and labels', () => {
  it('bends a long chain into columns and keeps a short one straight', () => {
    const l = layoutOf(worstTree())
    const marathon = ['Walk 30 min', 'Run 1 km', 'Run 3 km', 'Run 5 km', 'Run 8 km'].map((t) => nodeOf(l, t))
    const sameLine = (ns: { x: number; y: number }[]) =>
      new Set(ns.map((n) => Math.round(n.x))).size === 1 || new Set(ns.map((n) => Math.round(n.y))).size === 1
    expect(sameLine(marathon.slice(0, 4))).toBe(true)
    expect(sameLine(['Run 8 km', 'Run 10 km', 'Run 13 km', 'Run 16 km'].map((t) => nodeOf(l, t)))).toBe(true)
    expect(sameLine(['Run 5 km', 'Run 8 km', 'Run 10 km'].map((t) => nodeOf(l, t)))).toBe(false)
  })

  it('wraps a name of at most 20 characters into at most two lines', () => {
    expect(wrapName('Plan')).toEqual(['Plan'])
    expect(wrapName('Plan a side project')).toEqual(['Plan a side', 'project'])
    expect(wrapName('Emergency fund plan')).toEqual(['Emergency', 'fund plan'])
    expect(wrapName('Supercalifragilistic')).toEqual(['Supercalif', 'ragilistic'])
    for (const t of [...demoTree().items, ...nestingTree().items, ...worstTree().items])
      expect(wrapName(t.title).length).toBeLessThanOrEqual(2)
  })
})

describe('the model', () => {
  it('is cached per model object and filter', () => {
    const model = buildModel(demoTree())
    expect(layoutRadial(model, null)).toBe(layoutRadial(model, null))
    expect(layoutRadial(model, null)).not.toBe(layoutRadial(buildModel(demoTree()), null))
  })

  it('copes with a tree without a root and with a root without branches', () => {
    expect(layoutRadial(buildModel({ items: [], edges: [] }), null).nodes).toEqual([])
    const B = treeBuilder()
    expect(layoutRadial(buildModel(B.tree()), null).root?.item.title).toBe('Root')
  })

  it('lays out the worst case well under 100 ms (best of three, so a busy machine does not fail it)', () => {
    const times = [0, 1, 2].map(() => {
      const model = buildModel(worstTree())
      const t0 = performance.now()
      layoutRadial(model, null)
      return performance.now() - t0
    })
    expect(Math.min(...times)).toBeLessThan(100)
  })
})
