import type { Key } from '../../i18n/en'
import type { TreeModel } from './model'
import type { NodeState } from './layout'
import type { TreeItem } from './queries'

export type T = (key: Key, params?: Record<string, string>) => string

export function statusText(t: T, item: TreeItem): string {
  return item.status ? t(`status.${item.status}`) : ''
}

/** A deadline in the past on a node that is not closed. */
export const isOverdue = (item: TreeItem, today: string) =>
  item.deadline !== null && (item.status === 'not_started' || item.status === 'active') && item.deadline < today

const STATE_KEY = {
  done: 'status.done',
  active: 'status.active',
  startable: 'tree.state.startable',
  locked: 'tree.state.locked',
  archived: 'status.archived',
} as const satisfies Record<NodeState, Key>

/** Names of the ancestors below the root, outermost first. */
export function pathOf(model: TreeModel, item: TreeItem): string {
  const names: string[] = []
  let parent = item.parentId ? model.itemById(item.parentId) : undefined
  while (parent && parent.parentId !== null) {
    names.unshift(parent.title)
    parent = model.itemById(parent.parentId)
  }
  return names.join(' › ')
}

/** Accessible name of a map item: name, path, status, overdue, predecessors and successors. */
export function mapLabel(t: T, model: TreeModel, item: TreeItem, state: NodeState | undefined, today: string): string {
  if (item.parentId === null) return t('tree.root')
  if (item.parentId === model.root?.id) return t('tree.branch.label', { title: item.title })
  if (item.kind === 'group') return t('tree.group.label', { title: item.title, path: pathOf(model, item) })
  const names = (items: TreeItem[]) => items.map((i) => i.title).join(', ')
  const preds = model.predecessors(item)
  const succs = model.successors(item)
  return [
    item.title,
    pathOf(model, item),
    [state ? t(STATE_KEY[state]) : '', isOverdue(item, today) ? t('tree.overdue') : ''].filter(Boolean).join(', '),
    preds.length > 0 ? `${t('tree.dependsOn')}: ${names(preds)}` : '',
    succs.length > 0 ? `${t('tree.unlocks')}: ${names(succs)}` : '',
  ]
    .filter(Boolean)
    .join('. ')
}
