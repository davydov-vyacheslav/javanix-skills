import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { errorKey } from '../../api/problems'
import { Link } from '../../components/Link'
import { useT } from '../../i18n'
import { useShell } from '../shell/useShell'
import { AddBranchDialog } from './BranchDialogs'
import { DetailPanel } from './DetailPanel'
import { buildModel } from './model'
import { useTree, type TreeItem } from './queries'
import { useAnnouncer, useSelection, useToday, useWide } from './state'
import { TreeMap } from './TreeMap'

// the phone frame pads the safe areas itself; in the shell the header owns the top and this region the bottom and right
const PHONE = 'flex h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col'
const IN_SHELL =
  'box-border flex h-[calc(100dvh-var(--pw-header-h,3.5rem)-env(safe-area-inset-top))] flex-col overflow-hidden overscroll-none pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]'
const toolButton = 'border-line bg-surface text-fg min-h-11 rounded-xl border px-4'

/** The tree screen: header, the radial map, and the detail of the selection. */
export function TreePage({ timeZone }: { timeZone: string | undefined }) {
  const t = useT()
  const tree = useTree()
  const wide = useWide()
  const inShell = useShell()
  const [selectedId, select] = useSelection()
  const model = useMemo(() => (tree.data ? buildModel(tree.data) : undefined), [tree.data])
  // the branch chip that narrows the map to one branch; a deleted branch is no filter any more
  const [pressed, setPressed] = useState<string | null>(null)
  const filter = pressed && model?.itemById(pressed) ? pressed : null
  const branchOf = (item: TreeItem) => model?.effectiveBranch(item)?.id
  /** Items of a hidden branch are not on the map, so they cannot be open. */
  const hidden = (item: TreeItem) => filter !== null && branchOf(item) !== undefined && branchOf(item) !== filter
  const found = selectedId ? model?.itemById(selectedId) : undefined
  const selected = found && !hidden(found) ? found : undefined
  // the status region says the latest outcome of a tree operation
  const [message, announce] = useAnnouncer()
  const [addingBranch, setAddingBranch] = useState(false)
  const [rewire, setRewire] = useState<{ nodeId: string; fromId: string } | null>(null)
  // the user's zone decides what "today" and "overdue" mean; nothing is shown before it is known
  const today = useToday(timeZone)
  if (rewire && rewire.nodeId !== selectedId) setRewire(null)

  // the first view centres on the selection when the page opens with one, and after a jump out of a filter; any
  // other new map (a chip press) fits the whole branch
  const [centreFirst, setCentreFirst] = useState(selectedId !== null)
  const placed = useCallback(() => setCentreFirst(false), [])
  /** A jump to an item of a hidden branch shows all branches again, so the item is on the map. */
  const onSelect = (item: TreeItem | null) => {
    if (item && hidden(item)) {
      setPressed(null)
      setCentreFirst(true)
      announce(t('tree.announce.filterAll'))
    }
    select(item)
  }
  const onFilter = (branch: TreeItem | null) => {
    setPressed(branch?.id ?? null)
    if (selected && branch && branchOf(selected) !== undefined && branchOf(selected) !== branch.id) select(null)
    announce(branch ? t('tree.announce.filtered', { title: branch.title }) : t('tree.announce.filterAll'))
  }

  // closing the detail (button, Escape, Back) returns focus to the item it was about
  const lastSelected = useRef<string | null>(null)
  useEffect(() => {
    if (lastSelected.current && !selectedId)
      document.querySelector<HTMLElement>(`[data-item-id="${lastSelected.current}"]`)?.focus()
    lastSelected.current = selectedId
  }, [selectedId])

  let content
  if (tree.isPending || today === undefined) content = <p className="text-muted p-4">{t('common.loading')}</p>
  else if (tree.isError || !model)
    content = (
      <div className="space-y-4 p-4">
        <p role="alert">{t(errorKey(tree.error))}</p>
        <button type="button" className={toolButton} onClick={() => void tree.refetch()}>
          {t('common.retry')}
        </button>
      </div>
    )
  else if (model.branches.length === 0)
    content = (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 p-4 text-center">
        <svg aria-hidden="true" width="72" height="72" viewBox="-36 -36 72 72">
          <circle r={28} className="fill-surface stroke-fg" strokeWidth={2.5} />
          <text y={4} textAnchor="middle" fontSize={12} fontWeight={700} className="fill-fg">
            {t('tree.root')}
          </text>
        </svg>
        <p>{t('tree.empty')}</p>
        <button type="button" className={toolButton} onClick={() => setAddingBranch(true)}>
          {t('tree.addBranch')}
        </button>
      </div>
    )
  else {
    const sheet = selected && !wide
    content = (
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col">
          <TreeMap
            model={model}
            today={today}
            filter={filter}
            onFilter={onFilter}
            selectedId={selected?.id ?? null}
            sheet={sheet === true}
            centreFirst={centreFirst}
            onPlaced={placed}
            onSelect={onSelect}
          />
        </div>
        {selected && (
          <DetailPanel
            key={selected.id}
            item={selected}
            model={model}
            today={today}
            wide={wide}
            onSelect={onSelect}
            onClose={() => select(null)}
            announce={announce}
            onAddBranch={() => setAddingBranch(true)}
            onRewireDone={() => setRewire(null)}
            rewireFrom={rewire?.nodeId === selected.id ? rewire.fromId : undefined}
            onRewire={(successor, fromId) => {
              setRewire({ nodeId: successor.id, fromId })
              select(successor)
            }}
          />
        )}
      </div>
    )
  }

  return (
    <div className={inShell ? IN_SHELL : PHONE}>
      {inShell ? (
        <h1 className="sr-only">{t('tree.title')}</h1>
      ) : (
        <header className="border-line bg-surface flex min-h-14 shrink-0 items-center gap-3 border-b px-4">
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold">{t('tree.title')}</h1>
          <Link to="/settings" className="flex min-h-11 items-center px-2 font-medium">
            {t('settings.title')}
          </Link>
        </header>
      )}
      <div className="flex min-h-0 flex-1 flex-col">{content}</div>
      {model && addingBranch && (
        <AddBranchDialog
          model={model}
          onClose={() => setAddingBranch(false)}
          onDone={(title) => {
            announce(t('tree.announce.created', { title }))
            setAddingBranch(false)
            select(null)
          }}
        />
      )}
      {createPortal(
        <p role="status" className="sr-only">
          {message}
        </p>,
        document.body,
      )}
    </div>
  )
}
