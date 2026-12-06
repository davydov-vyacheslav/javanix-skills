import { useState } from 'react'
import { errorKey } from '../../api/problems'
import { Dialog } from '@javanix-portal/widgets'
import { fieldClass } from '../../components/formFields'
import { buttonClass } from '../../components/Section'
import { useT } from '../../i18n'
import { BranchDot } from './BranchDot'
import type { TreeModel } from './model'
import { statusText } from './nodeText'
import type { TreeItem } from './queries'
import { StatusIcon } from './StatusIcon'

interface Props {
  title: string
  model: TreeModel
  candidates: TreeItem[]
  /** May throw an ApiError: the picker stays open and shows it. */
  onPick: (node: TreeItem) => Promise<void> | void
  onClose: () => void
}

/** Searchable list of tasks grouped by branch; the way to choose an existing task as a dependency. */
export function Picker({ title, model, candidates, onPick, onClose }: Props) {
  const t = useT()
  const [filter, setFilter] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const allowed = new Set(candidates.map((c) => c.id))
  const needle = filter.trim().toLowerCase()
  const groups = model.branches
    .map((branch) => ({
      branch,
      nodes: model.descendants(branch).filter((n) => allowed.has(n.id) && n.title.toLowerCase().includes(needle)),
    }))
    .filter((g) => g.nodes.length > 0)

  const pick = async (node: TreeItem) => {
    setBusy(true)
    try {
      await onPick(node)
    } catch (e) {
      setError(t(errorKey(e)))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title={title} onClose={onClose}>
      <label className="block">
        {t('tree.picker.filter')}
        <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} className={fieldClass} />
      </label>
      {error && (
        <p role="alert" className="text-danger mt-3">
          {error}
        </p>
      )}
      {groups.length === 0 && <p className="text-muted mt-3">{t('tree.picker.empty')}</p>}
      {groups.map(({ branch, nodes }) => (
        <section key={branch.id} className="mt-3">
          <h3 className="text-muted flex items-center gap-2 text-sm font-medium">
            <BranchDot color={branch.effectiveColor} />
            {branch.title}
          </h3>
          <ul className="divide-line divide-y">
            {nodes.map((node) => (
              <li key={node.id}>
                <button
                  type="button"
                  disabled={busy}
                  className="hover:bg-surface-2 active:bg-surface-2 flex min-h-11 w-full items-center gap-2 rounded-lg px-1 py-1 text-left"
                  onClick={() => void pick(node)}
                >
                  <span className="min-w-0 flex-1 break-words">{node.title}</span>
                  <span className="text-muted flex shrink-0 items-center gap-1 text-sm">
                    <StatusIcon status={node.status ?? 'not_started'} />
                    {statusText(t, node)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <div className="mt-4 flex justify-end">
        <button type="button" className={buttonClass} onClick={onClose}>
          {t('common.cancel')}
        </button>
      </div>
    </Dialog>
  )
}
