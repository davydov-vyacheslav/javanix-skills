import { describe, expect, it } from 'vitest'
import { SAMPLE_TREE } from './sampleTree'

const { items, edges } = SAMPLE_TREE
const byId = new Map(items.map((i) => [i.id, i]))

describe('sample tree fixture (mirrors the backend SampleTreeListener)', () => {
  it('has unique ids, one root and four branches', () => {
    expect(byId.size).toBe(items.length)
    expect(items.filter((i) => i.parentId === null)).toHaveLength(1)
    const root = items.find((i) => i.parentId === null)!
    expect(items.filter((i) => i.parentId === root.id).map((i) => i.title)).toEqual([
      'Sport',
      'Soft skills',
      'Certifications',
      'Projects',
    ])
  })

  it('has titles of 1 to 20 characters and parents that exist', () => {
    for (const i of items) {
      expect(i.title.length).toBeGreaterThanOrEqual(1)
      expect(i.title.length).toBeLessThanOrEqual(20)
      if (i.parentId !== null) expect(byId.has(i.parentId)).toBe(true)
    }
  })

  it('gives tasks a status, groups none, and only branches a colour', () => {
    for (const i of items) {
      expect(i.status === null).toBe(i.kind === 'group')
      expect(i.color !== null).toBe(i.parentId !== null && byId.get(i.parentId)!.parentId === null)
    }
  })

  it('has edges between existing items that end on tasks, none leaving an archived task, no repeats', () => {
    const seen = new Set<string>()
    for (const e of edges) {
      expect(byId.get(e.predecessorId)).toBeDefined()
      expect(byId.get(e.successorId)?.kind).toBe('node')
      expect(byId.get(e.predecessorId)?.status).not.toBe('archived')
      const key = `${e.predecessorId}>${e.successorId}`
      expect(seen.has(key)).toBe(false)
      seen.add(key)
    }
    for (const i of items.filter((x) => x.kind === 'node')) expect(edges.some((e) => e.successorId === i.id)).toBe(true)
  })

  it('keeps the edge invariant: a started task has all predecessors done', () => {
    for (const e of edges) {
      const p = byId.get(e.predecessorId)!
      const s = byId.get(e.successorId)!
      if (p.kind === 'node' && s.status !== 'not_started') expect(p.status).toBe('done')
    }
  })

  it('matches the backend sample in size: 30 items, 19 tasks', () => {
    expect(items).toHaveLength(30)
    expect(items.filter((i) => i.kind === 'node')).toHaveLength(19)
  })
})
