import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useT } from '../i18n'
import { inertOutside } from './inertOutside'
import { buttonClass, primaryClass } from './Section'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
}

/**
 * Modal sheet: bottom sheet on phones, centred from 640px. Focus moves in (the first field unless a child asked
 * for it), Escape closes without reaching the sheet underneath, and closing returns focus to the opener. The sheet
 * is rendered straight into `body` and everything else there is made inert while it is open, so focus and
 * assistive technology cannot leave it (`aria-modal` alone does not stop Tab).
 */
export function Dialog({ title, onClose, children }: Props) {
  const titleId = useId()
  const ref = useRef<HTMLDivElement>(null)
  const overlay = useRef<HTMLDivElement>(null)
  const [opener] = useState(() => document.activeElement)

  useEffect(() => {
    if (!ref.current?.contains(document.activeElement))
      ref.current?.querySelector<HTMLElement>('input, textarea, button')?.focus()
    const release = inertOutside(overlay.current)
    return () => {
      release()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [opener])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    onClose()
  }

  return createPortal(
    <div ref={overlay} className="fixed inset-0 z-30 flex items-end justify-center bg-black/50 sm:items-center sm:p-4">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        className="bg-surface max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:rounded-2xl"
      >
        <h2 id={titleId} className="mb-3 text-lg font-semibold break-words">
          {title}
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}

interface FooterProps {
  error: string | null
  busy: boolean
  submitLabel: string
  disabled?: boolean
  onCancel: () => void
}

/** Error line plus Cancel and the submit button of a dialog form. */
export function FormFooter({ error, busy, submitLabel, disabled, onCancel }: FooterProps) {
  const t = useT()
  return (
    <>
      {error && (
        <p role="alert" className="text-danger mt-3">
          {error}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={buttonClass} onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button type="submit" className={primaryClass} disabled={busy || disabled}>
          {submitLabel}
        </button>
      </div>
    </>
  )
}

export const fieldClass = 'border-line bg-bg text-fg mt-1 block min-h-11 w-full rounded-xl border px-3 py-2'
