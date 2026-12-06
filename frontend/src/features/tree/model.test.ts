import { describe, expect, it } from 'vitest'
import { sampleTree } from '../../test/mockApi'
import { buildModel, edgeKey, edgeOf } from './model'
import type { TreeItem } from './queries'

const tree = sampleTree()
const model = buildModel(tree)
const get = (title: string): TreeItem => tree.items.find((i) => i.title === title)!
const titles = (items: TreeItem[]) => items.map((i) => i.title)

describe('model', () => {
  it('orders children by creation, then id', () => {
    expect(titles(model.branches)).toEqual(['Sport', 'Soft skills'])
    expect(titles(model.children(get('Soft skills')))).toEqual(['Languages', 'Diction'])
    const a = {
      ...get('B1'),
      parentId: get('Languages').id,
      id: 'b',
      title: 'second',
      createdAt: '2027-01-01T00:00:00Z',
    }
    const b = { ...a, id: 'a', title: 'first' }
    const same = buildModel({ items: [get('Languages'), a, b], edges: [] })
    expect(titles(same.children(get('Languages')))).toEqual(['first', 'second'])
  })

  it('finds the effective branch through nested groups', () => {
    expect(model.effectiveBranch(get('10 km'))?.title).toBe('Sport')
    expect(model.effectiveBranch(get('B1'))?.title).toBe('Soft skills') // group under a group under a group
    expect(model.effectiveBranch(get('Diction'))?.title).toBe('Soft skills')
    expect(model.effectiveBranch(get('Sport'))?.title).toBe('Sport')
    expect(model.effectiveBranch(model.root!)).toBeUndefined()
  })

  it('lists predecessors and successors over node edges only, across branches', () => {
    expect(titles(model.predecessors(get('10 km')))).toEqual(['5 km'])
    expect(titles(model.successors(get('10 km')))).toEqual(['B1'])
    expect(titles(model.predecessors(get('B1')))).toEqual(['10 km'])
    expect(model.predecessors(get('5 km'))).toEqual([])
    expect(model.successors(get('B1'))).toEqual([])
  })

  it('finds the entry edge', () => {
    expect(model.entryEdge(get('5 km'))?.predecessorId).toBe(get('Running').id)
    expect(model.entryEdge(get('Diction'))?.predecessorId).toBe(get('Soft skills').id)
    expect(model.entryEdge(get('10 km'))).toBeUndefined()
  })

  it('collects what a deletion takes along: group contents and transitive successors', () => {
    expect(titles(model.deletionScope([get('5 km')]))).toEqual(['5 km', '10 km', 'B1'])
    expect(titles(model.deletionScope([get('B1')]))).toEqual(['B1'])
    expect(titles(model.deletionScope([get('Running')]))).toEqual(['Running', '5 km', '10 km', 'B1'])
    expect(titles(model.deletionScope([get('B1'), get('Diction')]))).toEqual(['B1', 'Diction'])
  })

  it('collects descendants at any depth, groups included', () => {
    expect(titles(model.descendants(get('Soft skills')))).toEqual(['Languages', 'English', 'B1', 'Diction'])
    expect(titles(model.descendants(get('Languages')))).toEqual(['English', 'B1'])
    expect(titles(model.descendants(get('Running')))).toEqual(['5 km', '10 km'])
  })

  it('copes with a tree that has no root yet', () => {
    const empty = buildModel({ items: [], edges: [] })
    expect(empty.branches).toEqual([])
  })
})

describe('edgeOf', () => {
  const id = (title: string) => get(title).id

  it('finds a task-to-task edge by its key and nothing else', () => {
    const found = edgeOf(model, edgeKey({ predecessorId: id('5 km'), successorId: id('10 km') }))
    expect(found?.from.title).toBe('5 km')
    expect(found?.to.title).toBe('10 km')
    // the reverse, an entry edge from a group, an unknown id and garbage
    expect(edgeOf(model, `${id('10 km')},${id('5 km')}`)).toBeUndefined()
    expect(edgeOf(model, `${id('Running')},${id('5 km')}`)).toBeUndefined()
    expect(edgeOf(model, `nope,${id('5 km')}`)).toBeUndefined()
    expect(edgeOf(model, 'x')).toBeUndefined()
  })
})
