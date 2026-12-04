import { useState, type FormEvent } from 'react'
import { errorKey } from '../../api/problems'
import { Dialog } from '@davydov-vyacheslav/widgets'
import { FormFooter } from '../../components/formFields'
import { useT } from '../../i18n'
import { NameField } from './NameField'
import type { TreeModel } from './model'
import { BRANCH_COLORS, BRANCH_VAR, isBranchColor } from './palette'
import { useCreateGroup, useUpdateGroup, type BranchColor, type TreeItem } from './queries'

/** Eight swatches as native radio buttons: one tab stop, arrow keys, the colour name as the accessible name. */
function ColourPicker({
  value,
  onChange,
  focusSelected,
}: {
  value: BranchColor
  onChange: (color: BranchColor) => void
  /** Focus the selected swatch on mount (a dialog without a text field). */
  focusSelected?: boolean
}) {
  const t = useT()
  return (
    <div role="radiogroup" aria-label={t('tree.colour')} className="mt-1 flex flex-wrap gap-1">
      {BRANCH_COLORS.map((color) => (
        <label key={color} className="relative flex size-11 cursor-pointer items-center justify-center">
          <input
            type="radio"
            name="branch-colour"
            aria-label={t(`color.${color}`)}
            checked={value === color}
            autoFocus={focusSelected && value === color}
            onChange={() => onChange(color)}
            className="peer sr-only"
          />
          <span
            className="peer-focus-visible:outline-accent peer-checked:ring-fg size-8 rounded-full ring-offset-2 peer-checked:ring-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4"
            style={{ background: BRANCH_VAR[color] }}
          />
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-bg pointer-events-none absolute opacity-0 peer-checked:opacity-100"
          >
            <path d="M3 8.5l3.5 3.5L13 4.5" />
          </svg>
        </label>
      ))}
    </div>
  )
}

/** The first palette colour no branch uses yet; all taken falls back to the first. */
const firstUnused = (model: TreeModel): BranchColor =>
  BRANCH_COLORS.find((c) => !model.branches.some((b) => b.color === c)) ?? BRANCH_COLORS[0]!

interface AddProps {
  model: TreeModel
  onDone: (title: string) => void
  onClose: () => void
}

/** New branch under the root. The id is made when the dialog opens, so a repeated submit is the same request. */
export function AddBranchDialog({ model, onDone, onClose }: AddProps) {
  const t = useT()
  const [id] = useState(() => crypto.randomUUID())
  const [title, setTitle] = useState('')
  const [color, setColor] = useState(() => firstUnused(model))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const createGroup = useCreateGroup()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const name = title.trim()
      await createGroup.mutateAsync({ id, parentId: model.root!.id, title: name, color })
      onDone(name)
    } catch (e) {
      setError(t(errorKey(e)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title={t('tree.addBranch')} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)}>
        <NameField value={title} onChange={setTitle} invalid={error !== null} />
        <div className="mt-3">
          {t('tree.colour')}
          <ColourPicker value={color} onChange={setColor} />
        </div>
        <FormFooter
          error={error}
          busy={busy}
          disabled={title.trim() === ''}
          submitLabel={t('tree.create')}
          onCancel={onClose}
        />
      </form>
    </Dialog>
  )
}

interface ColourProps {
  branch: TreeItem
  onDone: (title: string) => void
  onClose: () => void
}

/** Recolour a branch; everything below it follows (the colour is only stored on the branch). */
export function ColourDialog({ branch, onDone, onClose }: ColourProps) {
  const t = useT()
  const [color, setColor] = useState(() => (isBranchColor(branch.color) ? branch.color : BRANCH_COLORS[0]!))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const updateGroup = useUpdateGroup()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await updateGroup.mutateAsync({ id: branch.id, color, version: branch.version })
      onDone(branch.title)
    } catch (e) {
      setError(t(errorKey(e)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title={t('tree.colour.title', { title: branch.title })} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)}>
        <ColourPicker value={color} onChange={setColor} focusSelected />
        <FormFooter error={error} busy={busy} submitLabel={t('tree.save')} onCancel={onClose} />
      </form>
    </Dialog>
  )
}
