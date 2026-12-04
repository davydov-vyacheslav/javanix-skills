import { useT } from '../i18n'
import { buttonClass, primaryClass } from './Section'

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
