import { describe, expect, it } from 'vitest'
import { canConnect, canRewire, dropTarget, edgeHitWidth, handlePoints, rewirePlan } from './connect'
import type { NodeLayout } from './layout'
import { buildModel } from './model'
import { sampleTree } from '../../test/mockApi'

const tree = sampleTree()
const model = buildModel(tree)
const id = (title: string) => tree.items.find((i) => i.title === title)!.id

describe('canConnect', () => {
  it('accepts a new link between two tasks', () => {
    expect(canConnect(model, id('Diction'), id('B1'))).toBe(true)
  })
  it('refuses itself, a repeat, a loop, a group and an unknown id', () => {
    expect(canConnect(model, id('B1'), id('B1'))).toBe(false)
    expect(canConnect(model, id('10 km'), id('B1'))).toBe(false)
    // 5 km -> 10 km -> B1 exists: B1 -> 5 km closes a loop
    expect(canConnect(model, id('B1'), id('5 km'))).toBe(false)
    expect(canConnect(model, id('Diction'), id('Sport'))).toBe(false)
    expect(canConnect(model, id('Diction'), 'nope')).toBe(false)
  })
  it('refuses an archived source but not an archived target', () => {
    const t = sampleTree()
    const diction = t.items.find((i) => i.title === 'Diction')!
    diction.status = 'archived'
    const m = buildModel(t)
    expect(canConnect(m, diction.id, t.items.find((i) => i.title === 'B1')!.id)).toBe(false)
    expect(canConnect(m, t.items.find((i) => i.title === 'B1')!.id, diction.id)).toBe(true)
  })
})

describe('dropTarget', () => {
  const at = (x: number, y: number) => ({ item: { id: `${x}` }, x, y }) as unknown as NodeLayout
  const nodes = [at(0, 0), at(30, 0)]
  it('takes the nearest node within 22 screen px', () => {
    expect(dropTarget(nodes, { x: 20, y: 0 }, 1)?.item.id).toBe('30')
    expect(dropTarget(nodes, { x: 10, y: 0 }, 1)?.item.id).toBe('0')
  })
  it('is empty space farther away, and the zone shrinks in world units as the camera zooms in', () => {
    expect(dropTarget(nodes, { x: 0, y: 40 }, 1)).toBeUndefined()
    expect(dropTarget(nodes, { x: 0, y: 15 }, 1)?.item.id).toBe('0')
    expect(dropTarget(nodes, { x: 0, y: 15 }, 2)).toBeUndefined()
  })
})

describe('canRewire and rewirePlan', () => {
  const edge = { predecessorId: id('10 km'), successorId: id('B1') }

  it('adds the new edge and removes the old one, for either end', () => {
    expect(rewirePlan(edge, 'end', id('Diction'))).toEqual({
      add: { predecessorId: id('10 km'), successorId: id('Diction') },
      remove: edge,
    })
    expect(rewirePlan(edge, 'start', id('Diction'))).toEqual({
      add: { predecessorId: id('Diction'), successorId: id('B1') },
      remove: edge,
    })
  })

  it('plans nothing for the node the end already is on', () => {
    expect(rewirePlan(edge, 'end', id('B1'))).toBeUndefined()
    expect(rewirePlan(edge, 'start', id('10 km'))).toBeUndefined()
  })

  it('accepts only a target the new link can go to', () => {
    expect(canRewire(model, edge, 'end', id('Diction'))).toBe(true)
    expect(canRewire(model, edge, 'start', id('Diction'))).toBe(true)
    // 5 km -> 10 km exists: 10 km -> 5 km would be a loop; the end cannot stay or go to a group
    expect(canRewire(model, edge, 'end', id('5 km'))).toBe(false)
    expect(canRewire(model, edge, 'end', id('B1'))).toBe(false)
    expect(canRewire(model, edge, 'end', id('Sport'))).toBe(false)
    expect(canRewire(model, edge, 'start', id('B1'))).toBe(false)
  })
})

describe('edge hit area and handles', () => {
  it('keeps the invisible stroke 44 screen px wide at any zoom', () => {
    expect(edgeHitWidth(1)).toBe(44)
    expect(edgeHitWidth(2) * 2).toBe(44)
    expect(edgeHitWidth(0.5) * 0.5).toBe(44)
  })

  it('puts the handles just inside the ends, never past the middle of a short arrow', () => {
    const long = handlePoints([0, 0, 100, 0], 1)
    expect(long.start).toEqual({ x: 14, y: 0 })
    expect(long.end).toEqual({ x: 86, y: 0 })
    expect(handlePoints([0, 0, 100, 0], 2).start.x).toBe(7)
    const short = handlePoints([0, 0, 0, 30], 1)
    expect(short.start.y).toBeCloseTo(10)
    expect(short.end.y).toBeCloseTo(20)
  })
})
