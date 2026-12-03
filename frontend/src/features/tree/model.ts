import type { Edge, Tree, TreeItem } from './queries'

export interface TreeModel {
  root: TreeItem | undefined
  /** Children of the root, by creation. */
  branches: TreeItem[]
  itemById: (id: string) => TreeItem | undefined
  /** Direct children (groups and nodes), by creation time, then id. */
  children: (parent: TreeItem) => TreeItem[]
  /** The branch an item lives in (itself for a branch); undefined for the root. */
  effectiveBranch: (item: TreeItem) => TreeItem | undefined
  /** Nodes this node depends on (node-to-node edges only). */
  predecessors: (node: TreeItem) => TreeItem[]
  /** Nodes that depend on this node. */
  successors: (node: TreeItem) => TreeItem[]
  /** The implicit edge from the parent group, when the node has one. */
  entryEdge: (node: TreeItem) => Edge | undefined
  /** All incoming edges, the entry edge included (the last one cannot be removed). */
  incomingCount: (node: TreeItem) => number
  /** The items and everything that goes with them: group contents and transitive successors; the given items first. */
  deletionScope: (items: TreeItem[]) => TreeItem[]
  /** Everything below a group at any depth, by creation. */
  descendants: (group: TreeItem) => TreeItem[]
}

const byCreation = (a: TreeItem, b: TreeItem) =>
  a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0

function group<K, V>(entries: Iterable<[K, V]>): Map<K, V[]> {
  const map = new Map<K, V[]>()
  for (const [key, value] of entries) map.set(key, [...(map.get(key) ?? []), value])
  return map
}

/** Pure selectors over one tree response; build once per response. */
export function buildModel(tree: Tree): TreeModel {
  const byId = new Map(tree.items.map((i) => [i.id, i]))
  const itemById = (id: string) => byId.get(id)
  const childMap = group(
    tree.items
      .filter((i) => i.parentId !== null)
      .sort(byCreation)
      .map((i): [string, TreeItem] => [i.parentId as string, i]),
  )
  const children = (parent: TreeItem) => childMap.get(parent.id) ?? []
  const root = tree.items.find((i) => i.parentId === null)
  const nodeEdges = tree.edges.filter((e) => byId.get(e.predecessorId)?.kind === 'node')
  const incoming = group(tree.edges.map((e): [string, Edge] => [e.successorId, e]))
  const succMap = group(nodeEdges.map((e): [string, string] => [e.predecessorId, e.successorId]))
  const predMap = group(nodeEdges.map((e): [string, string] => [e.successorId, e.predecessorId]))

  const resolve = (ids: string[] | undefined) =>
    (ids ?? [])
      .map((id) => byId.get(id))
      .filter((i): i is TreeItem => i !== undefined)
      .sort(byCreation)
  const successors = (node: TreeItem) => resolve(succMap.get(node.id))

  const effectiveBranch = (item: TreeItem): TreeItem | undefined => {
    let current: TreeItem | undefined = item
    while (current && current.parentId !== null && current.parentId !== root?.id) current = byId.get(current.parentId)
    return current?.parentId === null ? undefined : current
  }

  const descendants = (grp: TreeItem): TreeItem[] =>
    children(grp).flatMap((child) => (child.kind === 'group' ? [child, ...descendants(child)] : [child]))

  return {
    root,
    branches: root ? children(root) : [],
    itemById,
    children,
    effectiveBranch,
    predecessors: (node) => resolve(predMap.get(node.id)),
    successors,
    entryEdge: (node) => incoming.get(node.id)?.find((e) => byId.get(e.predecessorId)?.kind === 'group'),
    incomingCount: (node) => incoming.get(node.id)?.length ?? 0,
    deletionScope: (items) => {
      const seen = new Set(items.map((i) => i.id))
      const queue = [...items]
      for (const current of queue)
        for (const next of current.kind === 'group' ? children(current) : successors(current)) {
          if (seen.has(next.id)) continue
          seen.add(next.id)
          queue.push(next)
        }
      return queue
    },
    descendants,
  }
}
