import type { Action } from './itemActions'
import type { T } from './nodeText'

/**
 * The actions of a selected edge, for its panel and its context menu: only Delete. The server decides whether the
 * edge may go; the dialog shows its refusal. The two names are links in the panel.
 */
export function edgeActions({ t, onDelete }: { t: T; onDelete: () => void }): Action[] {
  return [{ id: 'delete', label: t('tree.action.delete'), icon: 'trash', run: onDelete, tone: 'danger' }]
}
