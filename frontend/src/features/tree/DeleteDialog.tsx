import { useState } from 'react'
import { ApiError, errorKey } from '../../api/problems'
import { Dialog } from '@davydov-vyacheslav/widgets'
import { buttonClass, dangerClass } from '../../components/Section'
import { useT } from '../../i18n'
import type { TreeModel } from './model'
import { useDeleteItems, type Edge, type TreeItem } from './queries'

interface Props {
  item: TreeItem
  model: TreeModel
  onDone: () => void
  /** Jump to an item outside the deletion (from the blocking-links report). */
  onOpen: (item: TreeItem) => void
  onClose: () => void
}

const LISTED = 5

/**
 * Deleting one item. The preview is computed locally when the dialog opens and stays as it was. Like the server, it
 * asks for `recursive` whenever the item has a successor or content; the server answer wins: blocking links turn the
 * dialog into a report, any failure says that nothing was deleted (the request is atomic).
 */
export function DeleteDialog({ item, model, onDone, onOpen, onClose }: Props) {
  const t = useT()
  const deleteItems = useDeleteItems()
  const [{ more, needsRecursive }] = useState(() => ({
    more: model.deletionScope([item]).slice(1),
    needsRecursive: (item.kind === 'group' ? model.children(item) : model.successors(item)).length > 0,
  }))
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [blocking, setBlocking] = useState<Edge[] | null>(null)

  const confirm = async () => {
    setError(null)
    try {
      await deleteItems.mutateAsync({ ids: [item.id], recursive: needsRecursive })
      onDone()
    } catch (e) {
      const edges = e instanceof ApiError && e.key === 'subtree_has_outside_edges' ? e.problem?.edges : undefined
      if (edges?.length) setBlocking(edges)
      else setError(t(errorKey(e)))
    }
  }

  const titleOf = (id: string) => model.itemById(id)?.title ?? ''
  const going = new Set([item, ...more].map((i) => i.id))
  const list = (items: TreeItem[]) => (
    <ul className="mt-1 list-disc pl-5">
      {items.map((i) => (
        <li key={i.id} className="break-words">
          {i.title}
        </li>
      ))}
    </ul>
  )

  if (blocking)
    return (
      <Dialog title={t('tree.delete.report.title')} onClose={onClose}>
        <ul className="divide-line divide-y">
          {blocking.map((edge) => {
            const from = model.itemById(edge.predecessorId)
            const outside = [model.itemById(edge.successorId), from].find((i) => i && !going.has(i.id))
            const text = t(from?.kind === 'group' ? 'tree.delete.edgeEntry' : 'tree.delete.edge', {
              from: titleOf(edge.predecessorId),
              to: titleOf(edge.successorId),
            })
            return (
              <li key={`${edge.predecessorId}-${edge.successorId}`} className="flex items-center gap-2 py-1">
                <span className="min-w-0 flex-1 break-words">{text}</span>
                {outside && (
                  <button
                    type="button"
                    aria-label={t('tree.delete.openLabel', { title: outside.title })}
                    className={`${buttonClass} shrink-0`}
                    onClick={() => onOpen(outside)}
                  >
                    {t('tree.delete.open')}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
        <p className="text-muted mt-3">{t('tree.delete.report.hint')}</p>
        <div className="mt-4 flex justify-end">
          <button type="button" autoFocus className={buttonClass} onClick={onClose}>
            {t('tree.panel.close')}
          </button>
        </div>
      </Dialog>
    )

  return (
    <Dialog title={t('tree.delete.title', { title: item.title })} onClose={onClose}>
      {needsRecursive && (
        <div>
          <p>{t('tree.delete.more', { count: String(more.length) })}</p>
          {more.length <= LISTED ? (
            list(more)
          ) : (
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center">
                {t('tree.delete.showAll', { count: String(more.length) })}
              </summary>
              {list(more)}
            </details>
          )}
          <label className="mt-2 flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="size-5"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
            />
            {t('tree.delete.understand', { count: String(more.length) })}
          </label>
        </div>
      )}
      <p className="text-muted mt-2">{t('tree.delete.body')}</p>
      {error && (
        <p role="alert" className="text-danger mt-3">
          {error} {t('tree.delete.atomic')}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" autoFocus className={buttonClass} onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button
          type="button"
          className={dangerClass}
          disabled={deleteItems.isPending || (needsRecursive && !confirmed)}
          onClick={() => void confirm()}
        >
          {t('tree.delete.confirm')}
        </button>
      </div>
    </Dialog>
  )
}
