import { useEffect, useId } from 'react'
import { buttonClass, dangerClass } from './Section'

interface Props {
  title: string
  body: string
  confirmLabel: string
  cancelLabel: string
  busy: boolean
  error: string | null
  onConfirm: () => void
  onCancel: () => void
}

/** Modal confirmation; focus starts on Cancel, an error keeps the dialog open. */
export function ConfirmDialog({ title, body, confirmLabel, cancelLabel, busy, error, onConfirm, onCancel }: Props) {
  const titleId = useId()
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onCancel])

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 p-4 sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bg-surface w-full max-w-sm rounded-xl p-4"
      >
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <p className="text-muted mt-2">{body}</p>
        {error && (
          <p role="alert" className="text-danger mt-3">
            {error}
          </p>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" autoFocus className={buttonClass} onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={dangerClass} disabled={busy} onClick={onConfirm}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
