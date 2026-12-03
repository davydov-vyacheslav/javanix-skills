import type { TreeModel } from './model'
import type { TreeItem } from './queries'

/** The layout tree: a node hangs from its first predecessor in the same group, else from its group; a branch from the root. */
function layoutParent(model: TreeModel, item: TreeItem): TreeItem | undefined {
  if (item.parentId === null) return undefined
  if (item.kind === 'node') {
    const before = model.predecessors(item).find((p) => p.parentId === item.parentId)
    if (before) return before
  }
  return model.itemById(item.parentId)
}

function layoutChildren(model: TreeModel, item: TreeItem): TreeItem[] {
  if (item.parentId === null) return model.branches
  if (item.kind === 'node') return model.successors(item).filter((s) => layoutParent(model, s) === item)
  return model.children(item).filter((c) => layoutParent(model, c) === item)
}

/**
 * The item an arrow key leads to: Right to the first child, Left toward the root, Up and Down to the neighbouring
 * sibling in creation order. Only items in `shown` (the current filter) count; undefined when there is nowhere to go.
 */
export function neighbour(
  model: TreeModel,
  key: string,
  current: TreeItem,
  shown: ReadonlySet<string>,
): TreeItem | undefined {
  const parent = layoutParent(model, current)
  if (key === 'ArrowLeft') return parent
  if (key === 'ArrowRight') return layoutChildren(model, current).find((c) => shown.has(c.id))
  if (!parent) return undefined
  const siblings = layoutChildren(model, parent).filter((c) => shown.has(c.id))
  return siblings[siblings.indexOf(current) + (key === 'ArrowDown' ? 1 : -1)]
}
