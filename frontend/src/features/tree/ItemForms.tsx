import { useState } from 'react'
import { errorKey } from '../../api/problems'
import { Dialog } from '@javanix-portal/widgets'
import { FormFooter, fieldClass } from '../../components/formFields'
import { buttonClass } from '../../components/Section'
import { useT } from '../../i18n'
import { ColourPicker } from './BranchDialogs'
import { NameField } from './NameField'
import { isBranchColor } from './palette'
import type { TreeModel } from './model'
import { Picker } from './Picker'
import { useCreateGroup, useCreateNode, useUpdateGroup, useUpdateNode, type TreeItem } from './queries'

const DETAILS_MAX = 10000

/** Runs a submit and keeps the dialog open with the translated message when it fails. */
export function useSubmit(run: () => Promise<void>) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (event: Pick<Event, 'preventDefault'>) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await run()
    } catch (e) {
      setError(t(errorKey(e)))
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, submit }
}

interface CreateProps {
  kind: 'node' | 'group'
  parent: TreeItem
  model: TreeModel
  onDone: (title: string) => void
  onClose: () => void
}

/** New task or subgroup under a group. The id is made when the dialog opens, so a repeated submit is the same request. */
export function CreateDialog({ kind, parent, model, onDone, onClose }: CreateProps) {
  const t = useT()
  const [id] = useState(() => crypto.randomUUID())
  const [title, setTitle] = useState('')
  const [after, setAfter] = useState<TreeItem[]>([])
  const [picking, setPicking] = useState(false)
  const createNode = useCreateNode()
  const createGroup = useCreateGroup()
  const { busy, error, submit } = useSubmit(async () => {
    const name = title.trim()
    if (kind === 'node')
      await createNode.mutateAsync({
        id,
        parentId: parent.id,
        title: name,
        predecessorIds: after.length ? after.map((a) => a.id) : undefined,
      })
    else await createGroup.mutateAsync({ id, parentId: parent.id, title: name })
    onDone(name)
  })
  const chosen = new Set(after.map((a) => a.id))
  const candidates = model.branches
    .flatMap((b) => model.descendants(b))
    .filter((n) => n.kind === 'node' && n.status !== 'archived' && !chosen.has(n.id))

  return (
    <>
      <Dialog
        title={t(kind === 'node' ? 'tree.createNode.title' : 'tree.createGroup.title', { title: parent.title })}
        onClose={onClose}
      >
        <form onSubmit={(e) => void submit(e)}>
          <NameField value={title} onChange={setTitle} invalid={error !== null} />
          {kind === 'node' && (
            <section className="mt-3">
              <h3 className="text-muted text-sm font-medium">{t('tree.comesAfter')}</h3>
              {after.length === 0 && <p className="text-muted py-2">{t('tree.comesAfter.hint')}</p>}
              <ul>
                {after.map((a) => (
                  <li key={a.id} className="flex min-h-11 items-center justify-between gap-2">
                    <span className="min-w-0 break-words">{a.title}</span>
                    <button
                      type="button"
                      aria-label={t('tree.comesAfter.remove', { title: a.title })}
                      className={buttonClass}
                      onClick={() => setAfter(after.filter((x) => x.id !== a.id))}
                    >
                      {t('tree.edge.remove')}
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className={`${buttonClass} mt-1`} onClick={() => setPicking(true)}>
                {t('tree.comesAfter.add')}
              </button>
            </section>
          )}
          <FormFooter
            error={error}
            busy={busy}
            disabled={title.trim() === ''}
            submitLabel={t('tree.create')}
            onCancel={onClose}
          />
        </form>
      </Dialog>
      {picking && (
        <Picker
          title={t('tree.comesAfter')}
          model={model}
          candidates={candidates}
          onPick={(node) => {
            setAfter([...after, node])
            setPicking(false)
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  )
}

interface EditProps {
  item: TreeItem
  onDone: (title: string) => void
  onClose: () => void
}

/**
 * Edit title, and for a task deadline and notes. The server replaces title, deadline and notes as a whole, so the
 * current values are always sent. The version is the item's latest: after a conflict the tree refetches and the next
 * save carries the new version, with the typed values kept.
 */
export function EditDialog({ item, onDone, onClose }: EditProps) {
  const t = useT()
  const isNode = item.kind === 'node'
  const closed = item.status === 'done' || item.status === 'archived'
  const [title, setTitle] = useState(item.title)
  const [deadline, setDeadline] = useState(item.deadline ?? '')
  const [details, setDetails] = useState(item.details ?? '')
  // only a branch has a colour (everything below inherits it); the edit form is the one place to change it
  const [color, setColor] = useState(item.color)
  const updateNode = useUpdateNode()
  const updateGroup = useUpdateGroup()
  const { busy, error, submit } = useSubmit(async () => {
    const name = title.trim()
    if (isNode)
      await updateNode.mutateAsync({
        id: item.id,
        title: name,
        deadline: deadline || undefined,
        details: details || undefined,
        version: item.version,
      })
    else
      await updateGroup.mutateAsync({
        id: item.id,
        title: name,
        color: isBranchColor(color) ? color : undefined,
        version: item.version,
      })
    onDone(name)
  })

  return (
    <Dialog title={t('tree.edit.title', { title: item.title })} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)}>
        <NameField value={title} onChange={setTitle} invalid={error !== null} />
        {isBranchColor(color) && (
          <div className="mt-3">
            {t('tree.colour')}
            <ColourPicker value={color} onChange={setColor} />
          </div>
        )}
        {isNode && (
          <>
            {!closed && (
              <label className="mt-3 block">
                {t('tree.field.deadline')}
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className={fieldClass}
                />
              </label>
            )}
            <label className="mt-3 block">
              {t('tree.details')}
              <textarea
                value={details}
                rows={5}
                maxLength={DETAILS_MAX}
                aria-describedby="details-count"
                onChange={(e) => setDetails(e.target.value)}
                className={fieldClass}
              />
            </label>
            <p id="details-count" className="text-muted mt-1 text-right text-sm">
              {details.length}/{DETAILS_MAX}
            </p>
          </>
        )}
        <FormFooter
          error={error}
          busy={busy}
          disabled={title.trim() === ''}
          submitLabel={t('tree.save')}
          onCancel={onClose}
        />
      </form>
    </Dialog>
  )
}
