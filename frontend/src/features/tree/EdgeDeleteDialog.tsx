import { useState } from 'react'
import { Dialog } from '@javanix-portal/widgets'
import { errorKey } from '../../api/problems'
import { buttonClass, dangerClass } from '../../components/Section'
import { useT } from '../../i18n'
import { useDeleteEdge, type Edge, type TreeItem } from './queries'

interface Props {
  from: TreeItem
  to: TreeItem
  onDone: (edge: Edge) => void
  onClose: () => void
}

/** Confirms the removal of one dependency; the server's refusal stays in the dialog, translated. */
export function EdgeDeleteDialog({ from, to, onDone, onClose }: Props) {
  const t = useT()
  const deleteEdge = useDeleteEdge()
  const [error, setError] = useState<string | null>(null)
  const edge = { predecessorId: from.id, successorId: to.id }

  const confirm = async () => {
    setError(null)
    try {
      await deleteEdge.mutateAsync(edge)
      onDone(edge)
    } catch (e) {
      setError(t(errorKey(e)))
    }
  }

  return (
    <Dialog title={t('tree.edge.delete.title', { from: from.title, to: to.title })} onClose={onClose}>
      <p>{t('tree.edge.delete.body')}</p>
      {error && (
        <p role="alert" className="text-danger mt-3">
          {error}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" autoFocus className={buttonClass} onClick={onClose}>
          {t('common.cancel')}
        </button>
        <button type="button" className={dangerClass} disabled={deleteEdge.isPending} onClick={() => void confirm()}>
          {t('tree.delete.confirm')}
        </button>
      </div>
    </Dialog>
  )
}
