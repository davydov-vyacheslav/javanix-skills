import { useT } from '../../i18n'
import { BranchDot } from './BranchDot'
import type { TreeModel } from './model'
import { isOverdue } from './nodeText'
import type { TreeItem } from './queries'
import { StatusIcon } from './StatusIcon'

interface Props {
  model: TreeModel
  today: string
  /** The branch the selection or the camera is in. */
  currentId: string | undefined
  onGo: (branch: TreeItem) => void
}

/** The tasks of a branch that are active and that are overdue. */
export function branchCounts(model: TreeModel, branch: TreeItem, today: string) {
  const tasks = model.descendants(branch).filter((n) => n.kind === 'node')
  return {
    active: tasks.filter((n) => n.status === 'active').length,
    overdue: tasks.filter((n) => isOverdue(n, today)).length,
  }
}

/** A flat list of the branches with a colour dot and the counts of active and overdue tasks; a row moves the camera. */
export function BranchList({ model, today, currentId, onGo }: Props) {
  const t = useT()
  return (
    <nav aria-label={t('tree.list.title')} className="p-2">
      <h2 className="text-muted px-2 py-2 text-sm font-medium">{t('tree.list.title')}</h2>
      <ul>
        {model.branches.map((branch) => {
          const { active, overdue } = branchCounts(model, branch, today)
          return (
            <li key={branch.id}>
              <button
                type="button"
                aria-current={branch.id === currentId ? 'true' : undefined}
                onClick={() => onGo(branch)}
                className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-left hover:bg-surface-2 active:bg-surface-2 ${branch.id === currentId ? 'bg-bg font-semibold' : ''}`}
              >
                <BranchDot color={branch.color} />
                <span className="min-w-0 flex-1 break-words">{branch.title}</span>
                {active > 0 && <Count n={active} label={t('tree.list.active', { count: String(active) })} />}
                {overdue > 0 && <Count n={overdue} danger label={t('tree.list.overdue', { count: String(overdue) })} />}
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** A small count; the glyph and number are for the eye (never colour alone), the full phrase for assistive technology. */
function Count({ n, label, danger }: { n: number; label: string; danger?: boolean }) {
  return (
    <span className={`flex shrink-0 items-center gap-1 text-sm ${danger ? 'text-danger' : 'text-muted'}`}>
      {danger ? <span aria-hidden="true">!</span> : <StatusIcon status="active" />}
      <span aria-hidden="true">{n}</span>
      <span className="sr-only">, {label}</span>
    </span>
  )
}
