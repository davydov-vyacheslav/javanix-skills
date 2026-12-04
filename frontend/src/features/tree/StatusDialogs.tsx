import { useState, type FormEvent } from 'react'
import { ApiError, errorKey } from '../../api/problems'
import { Dialog } from '@davydov-vyacheslav/widgets'
import { FormFooter, fieldClass } from '../../components/formFields'
import { buttonClass } from '../../components/Section'
import { useT } from '../../i18n'
import type { TreeModel } from './model'
import { DeleteDialog } from './DeleteDialog'
import { useTransitionNode, type TreeItem } from './queries'

interface DateProps {
  title: string
  label: string
  initial: string
  min?: string
  max: string
  /** An empty date is passed as undefined (the server default). */
  required?: boolean
  hint?: string
  /** Closes the dialog itself on success; a throw keeps it open with the translated message. */
  onSubmit: (date: string | undefined) => Promise<void>
  onClose: () => void
}

/** One date field with `min` and `max`; the same dialog serves transitions and date corrections. */
export function DateDialog({ title, label, initial, min, max, required, hint, onSubmit, onClose }: DateProps) {
  const t = useT()
  const [value, setValue] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await onSubmit(value || undefined)
    } catch (e) {
      setError(t(errorKey(e)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)}>
        <label className="block">
          {label}
          <input
            type="date"
            autoFocus
            required={required}
            min={min}
            max={max}
            value={value}
            aria-invalid={error !== null}
            onChange={(e) => setValue(e.target.value)}
            className={fieldClass}
          />
        </label>
        {hint && <p className="text-muted mt-1 text-sm">{hint}</p>}
        <FormFooter error={error} busy={busy} submitLabel={t('tree.save')} onCancel={onClose} />
      </form>
    </Dialog>
  )
}

interface TransitionProps {
  node: TreeItem
  to: 'active' | 'done' | 'archived'
  today: string
  onDone: () => void
  /** Archiving was refused because tasks depend on the node (ids from the problem). */
  onBlocked: (successorIds: string[]) => void
  onClose: () => void
}

/** Start, complete or archive with an optional date: not after today, and for closing not before the start. */
export function TransitionDialog({ node, to, today, onDone, onBlocked, onClose }: TransitionProps) {
  const t = useT()
  const transition = useTransitionNode()
  return (
    <DateDialog
      title={t(`tree.transition.${to}`, { title: node.title })}
      label={t('tree.transition.date')}
      hint={t('tree.transition.hint')}
      initial={today}
      min={to === 'active' ? undefined : (node.startedOn ?? undefined)}
      max={today}
      onClose={onClose}
      onSubmit={async (date) => {
        try {
          await transition.mutateAsync({ id: node.id, to, date })
          onDone()
        } catch (e) {
          if (e instanceof ApiError && e.key === 'has_successors') onBlocked(e.problem?.itemIds ?? [])
          else throw e
        }
      }}
    />
  )
}

interface BlockedProps {
  node: TreeItem
  /** From the problem details; empty falls back to the successors in the cached tree. */
  successorIds: string[]
  model: TreeModel
  onRewire: (successor: TreeItem) => void
  onDeleted: (title: string) => void
  onOpen: (item: TreeItem) => void
  onClose: () => void
}

/** Archiving changed nothing: each successor is deleted or rewired by the user, never automatically. */
export function BlockedDialog({ node, successorIds, model, onRewire, onDeleted, onOpen, onClose }: BlockedProps) {
  const t = useT()
  const [deleting, setDeleting] = useState<TreeItem | null>(null)
  const listed = successorIds.length ? successorIds.map((id) => model.itemById(id)) : model.successors(node)
  // a deleted successor disappears from the refetched tree
  const successors = listed.filter((s): s is TreeItem => s !== undefined)

  return (
    <>
      <Dialog title={t('tree.blocked.title')} onClose={onClose}>
        <p className="text-muted">{t('tree.blocked.body')}</p>
        {successors.length === 0 ? (
          <p className="mt-3">{t('tree.blocked.clear')}</p>
        ) : (
          <ul className="divide-line mt-3 divide-y">
            {successors.map((s) => (
              <li key={s.id} className="py-2">
                <p className="break-words">{s.title}</p>
                <div className="mt-1 flex gap-2">
                  <button
                    type="button"
                    aria-label={t('tree.blocked.deleteLabel', { title: s.title })}
                    className={buttonClass}
                    onClick={() => setDeleting(s)}
                  >
                    {t('tree.blocked.delete')}
                  </button>
                  <button
                    type="button"
                    aria-label={t('tree.blocked.rewireLabel', { title: s.title })}
                    className={buttonClass}
                    onClick={() => onRewire(s)}
                  >
                    {t('tree.blocked.rewire')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex justify-end">
          <button type="button" className={buttonClass} onClick={onClose}>
            {t('tree.blocked.close')}
          </button>
        </div>
      </Dialog>
      {deleting && (
        <DeleteDialog
          item={deleting}
          model={model}
          onDone={() => {
            onDeleted(deleting.title)
            setDeleting(null)
          }}
          onOpen={onOpen}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  )
}
