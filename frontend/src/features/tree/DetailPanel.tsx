import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { errorKey } from '../../api/problems'
import { inertOutside } from '../../components/inertOutside'
import { buttonClass } from '../../components/Section'
import { useLocale, useT } from '../../i18n'
import { formatDay } from '../../i18n/format'
import { BranchDot } from './BranchDot'
import { ColourDialog } from './BranchDialogs'
import { DeleteDialog } from './DeleteDialog'
import { CreateDialog, EditDialog } from './ItemForms'
import { Picker } from './Picker'
import { BlockedDialog, DateDialog, TransitionDialog } from './StatusDialogs'
import { isBranchColor } from './palette'
import type { TreeModel } from './model'
import { isOverdue, statusText } from './nodeText'
import { useCreateEdge, useDeleteEdge, useUpdateNode, type TreeItem } from './queries'
import { StatusIcon } from './StatusIcon'

interface Props {
  item: TreeItem
  model: TreeModel
  today: string
  /** Side panel from 1024px, bottom sheet below. */
  wide: boolean
  onSelect: (item: TreeItem) => void
  onClose: () => void
  /** The root's panel offers a new branch. */
  onAddBranch: () => void
  /** Outcome text for the status region. */
  announce: (message: string) => void
  /** Set by "Rewire..." of the blocked archive: this node should replace its dependency on `fromId`. */
  rewireFrom: string | undefined
  onRewire: (successor: TreeItem, fromId: string) => void
  /** The rewire is finished (the new dependency is added or the old one removed). */
  onRewireDone: () => void
}

type DateField = 'startedOn' | 'completedOn' | 'archivedOn'
type Transition = 'active' | 'done' | 'archived'
type Dialog =
  | { kind: 'edit' }
  | { kind: 'create'; as: 'node' | 'group' }
  | { kind: 'transition'; to: Transition }
  | { kind: 'blocked'; ids: string[] }
  | { kind: 'date'; field: DateField }
  | { kind: 'picker'; as: 'dependency' | 'dependent' }
  | { kind: 'delete' }
  | { kind: 'colour' }

const isClosed = (item: TreeItem) => item.status === 'done' || item.status === 'archived'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 py-1">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  )
}

export function DetailPanel({
  item,
  model,
  today,
  wide,
  onSelect,
  onClose,
  onAddBranch,
  announce,
  rewireFrom,
  onRewire,
  onRewireDone,
}: Props) {
  const t = useT()
  const locale = useLocale()
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  // tied to the item it happened on, so it disappears when the selection moves
  const [edgeFailure, setEdgeFailure] = useState<{ id: string; message: string } | null>(null)
  const edgeError = edgeFailure?.id === item.id ? edgeFailure.message : null
  const createEdge = useCreateEdge()
  const deleteEdge = useDeleteEdge()
  const updateNode = useUpdateNode()
  const day = (value: string) => formatDay(value, locale, today)
  const close = () => setDialog(null)

  // a new selection (also a jump from a dependency list) moves focus to the panel
  useEffect(() => heading.current?.focus(), [item.id])

  const removeEdge = async (predecessor: TreeItem, successor: TreeItem) => {
    setEdgeFailure(null)
    try {
      await deleteEdge.mutateAsync({ predecessorId: predecessor.id, successorId: successor.id })
      announce(t('tree.announce.edgeRemoved'))
      if (rewireFrom) onRewireDone()
    } catch (e) {
      setEdgeFailure({ id: item.id, message: t(errorKey(e)) })
    }
  }

  /** Why Remove is unavailable for the edge into `successor`, or undefined when it may be tried. */
  const removeBlock = (predecessor: TreeItem, successor: TreeItem) => {
    if (isClosed(predecessor) && isClosed(successor)) return t('tree.edge.reason.history')
    if (model.incomingCount(successor) <= 1) return t('tree.edge.reason.last')
    return undefined
  }

  const dependencies = (direction: 'dependency' | 'dependent', items: TreeItem[]) => (
    <section>
      <h3 className="text-muted mb-1 text-sm font-medium">
        {t(direction === 'dependency' ? 'tree.dependsOn' : 'tree.unlocks')}
      </h3>
      {direction === 'dependency' && rewireFrom && model.itemById(rewireFrom) && (
        <p className="text-accent mb-1">{t('tree.rewire.hint', { title: model.itemById(rewireFrom)!.title })}</p>
      )}
      {items.length === 0 ? (
        <p className="text-muted min-h-11 py-2">{t('tree.none')}</p>
      ) : (
        <ul className="divide-line divide-y">
          {items.map((other) => {
            const [predecessor, successor] = direction === 'dependency' ? [other, item] : [item, other]
            const reason = removeBlock(predecessor, successor)
            const reasonId = `${other.id}-${direction}-reason`
            return (
              <li key={other.id} className={other.id === rewireFrom ? 'outline-accent outline-2' : undefined}>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-2 py-1 text-left"
                    onClick={() => onSelect(other)}
                  >
                    <BranchDot color={other.effectiveColor} />
                    <span className="min-w-0 flex-1 break-words">{other.title}</span>
                    <span className="text-muted flex shrink-0 items-center gap-1 text-sm">
                      <StatusIcon status={other.status ?? 'not_started'} />
                      {statusText(t, other)}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={reason !== undefined || deleteEdge.isPending}
                    aria-describedby={reason ? reasonId : undefined}
                    aria-label={t(
                      direction === 'dependency' ? 'tree.edge.removeDependency' : 'tree.edge.removeDependent',
                      { title: other.title },
                    )}
                    className={`${buttonClass} shrink-0`}
                    onClick={() => void removeEdge(predecessor, successor)}
                  >
                    {t('tree.edge.remove')}
                  </button>
                </div>
                {reason && (
                  <p id={reasonId} className="text-muted pb-1 text-sm">
                    {reason}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <button
        type="button"
        className={`${buttonClass} mt-2`}
        onClick={() => setDialog({ kind: 'picker', as: direction })}
      >
        {t(direction === 'dependency' ? 'tree.edge.add' : 'tree.edge.addDependent')}
      </button>
    </section>
  )

  const isNode = item.kind === 'node'
  const isRoot = item.parentId === null
  const isBranch = item.parentId === model.root?.id
  const color = model.effectiveBranch(item)?.color ?? null
  const below = model.descendants(item)
  const overdue = isOverdue(item, today)
  const unfinished = model.predecessors(item).filter((p) => p.status !== 'done')
  const closed = isClosed(item)

  /** A started/done/archived row; closed tasks can correct the date. */
  const dateRow = (label: string, value: string | null, field: DateField) =>
    value && (
      <Row label={label}>
        <span className="inline-flex items-center gap-2">
          {day(value)}
          {closed && (
            <button
              type="button"
              aria-label={t('tree.dates.edit', { label })}
              className={buttonClass}
              onClick={() => setDialog({ kind: 'date', field })}
            >
              {t('tree.edit')}
            </button>
          )}
        </span>
      </Row>
    )

  // the root is never offered for deletion
  const deleteButton = item.parentId !== null && (
    <button type="button" className={buttonClass} onClick={() => setDialog({ kind: 'delete' })}>
      {t('tree.action.delete')}
    </button>
  )
  const openOutside = (other: TreeItem) => {
    close()
    onSelect(other)
  }

  const actions = isNode && (
    <div>
      <div className="flex flex-wrap gap-2">
        {item.status === 'not_started' && (
          <button
            type="button"
            disabled={unfinished.length > 0}
            className={buttonClass}
            onClick={() => setDialog({ kind: 'transition', to: 'active' })}
          >
            {t('tree.action.start')}
          </button>
        )}
        {item.status === 'active' && (
          <>
            <button type="button" className={buttonClass} onClick={() => setDialog({ kind: 'transition', to: 'done' })}>
              {t('tree.action.done')}
            </button>
            <button
              type="button"
              className={buttonClass}
              onClick={() => setDialog({ kind: 'transition', to: 'archived' })}
            >
              {t('tree.action.archive')}
            </button>
          </>
        )}
        {deleteButton}
      </div>
      {item.status === 'not_started' && unfinished.length > 0 && (
        <p className="text-muted mt-1">
          {t('tree.waitingFor')}{' '}
          {unfinished.map((p, i) => (
            <span key={p.id}>
              {i > 0 && ', '}
              <button
                type="button"
                className="text-accent inline-flex min-h-11 min-w-11 items-center underline"
                onClick={() => onSelect(p)}
              >
                {p.title}
              </button>
            </span>
          ))}
        </p>
      )}
      {closed && <p className="text-muted mt-1">{t('tree.closedNote')}</p>}
    </div>
  )

  const body = (
    <div className="space-y-4 p-4">
      <div className="flex items-start gap-2">
        <h2
          id={titleId}
          ref={heading}
          tabIndex={-1}
          className="min-w-0 flex-1 text-xl font-semibold break-words outline-none"
        >
          {isRoot ? t('tree.root') : item.title}
        </h2>
        {!isRoot && (
          <button type="button" className={`${buttonClass} shrink-0`} onClick={() => setDialog({ kind: 'edit' })}>
            {t(isBranch ? 'tree.rename' : 'tree.edit')}
          </button>
        )}
        <button
          type="button"
          className="border-line bg-surface text-fg min-h-11 shrink-0 rounded-xl border px-4"
          onClick={onClose}
        >
          {t('tree.panel.close')}
        </button>
      </div>
      {isNode ? (
        <>
          <p className="flex items-center gap-2">
            <StatusIcon status={item.status ?? 'not_started'} />
            {statusText(t, item)}
          </p>
          {actions}
          <dl className="divide-line divide-y">
            {item.deadline && (
              <Row label={t('tree.row.deadline')}>
                <span className={overdue ? 'text-danger' : undefined}>
                  {day(item.deadline)}
                  {overdue && `, ${t('tree.overdue')}`}
                </span>
              </Row>
            )}
            {dateRow(t('tree.row.started'), item.startedOn, 'startedOn')}
            {dateRow(t('status.done'), item.completedOn, 'completedOn')}
            {dateRow(t('status.archived'), item.archivedOn, 'archivedOn')}
          </dl>
          <section>
            <h3 className="text-muted mb-1 text-sm font-medium">{t('tree.details')}</h3>
            {item.details ? (
              <p className="break-words whitespace-pre-wrap">{item.details}</p>
            ) : (
              <p className="text-muted">{t('tree.noDetails')}</p>
            )}
          </section>
          {dependencies('dependency', model.predecessors(item))}
          {dependencies('dependent', model.successors(item))}
          {edgeError && (
            <p role="alert" className="text-danger">
              {edgeError}
            </p>
          )}
        </>
      ) : isRoot ? (
        <>
          <p className="text-muted">{t('tree.kind.root')}</p>
          <button type="button" className={buttonClass} onClick={onAddBranch}>
            {t('tree.addBranch')}
          </button>
        </>
      ) : (
        <>
          <p className="text-muted">{t(isBranch ? 'tree.kind.branch' : 'tree.kind.group')}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonClass} onClick={() => setDialog({ kind: 'create', as: 'node' })}>
              {t('tree.addNode')}
            </button>
            <button type="button" className={buttonClass} onClick={() => setDialog({ kind: 'create', as: 'group' })}>
              {t('tree.addGroup')}
            </button>
            {isBranch && (
              <button type="button" className={buttonClass} onClick={() => setDialog({ kind: 'colour' })}>
                {t('tree.colour.change')}
              </button>
            )}
            {deleteButton}
          </div>
          <dl className="divide-line divide-y">
            <Row label={t('tree.colour')}>
              <span className="inline-flex items-center gap-2">
                <BranchDot color={color} />
                {isBranchColor(color) ? t(`color.${color}`) : t('tree.none')}
              </span>
            </Row>
          </dl>
          <p>
            {t('tree.counts', {
              nodes: String(below.filter((d) => d.kind === 'node').length),
              groups: String(below.filter((d) => d.kind === 'group').length),
            })}
          </p>
        </>
      )}
    </div>
  )

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose()
  }

  const dateDialog = (field: DateField) => {
    const labels = { startedOn: t('tree.row.started'), completedOn: t('status.done'), archivedOn: t('status.archived') }
    const closing = field !== 'startedOn'
    const upper = field === 'startedOn' ? (item.completedOn ?? item.archivedOn) : null
    return (
      <DateDialog
        title={t('tree.dates.edit', { label: labels[field] })}
        label={labels[field]}
        initial={item[field] ?? ''}
        min={closing ? (item.startedOn ?? undefined) : undefined}
        max={upper && upper < today ? upper : today}
        required
        onClose={close}
        onSubmit={async (date) => {
          // title, deadline and notes are replaced as a whole: resend the current ones; absent dates stay unchanged
          await updateNode.mutateAsync({
            id: item.id,
            title: item.title,
            deadline: item.deadline ?? undefined,
            details: item.details ?? undefined,
            [field]: date,
            version: item.version,
          })
          announce(t('tree.announce.dateUpdated'))
          close()
        }}
      />
    )
  }

  const picker = (as: 'dependency' | 'dependent') => {
    const linked = new Set((as === 'dependency' ? model.predecessors(item) : model.successors(item)).map((n) => n.id))
    const candidates = model.branches
      .flatMap((b) => model.descendants(b))
      .filter(
        (n) =>
          n.kind === 'node' &&
          n.id !== item.id &&
          !linked.has(n.id) &&
          !(as === 'dependency' && n.status === 'archived'),
      )
    return (
      <Picker
        title={t(as === 'dependency' ? 'tree.picker.dependency' : 'tree.picker.dependent', { title: item.title })}
        model={model}
        candidates={candidates}
        onClose={close}
        onPick={async (other) => {
          await createEdge.mutateAsync(
            as === 'dependency'
              ? { predecessorId: other.id, successorId: item.id }
              : { predecessorId: item.id, successorId: other.id },
          )
          announce(t('tree.announce.edgeAdded'))
          if (rewireFrom) onRewireDone()
          close()
        }}
      />
    )
  }

  const dialogs = dialog && (
    <>
      {dialog.kind === 'edit' && (
        <EditDialog
          item={item}
          onClose={close}
          onDone={(title) => {
            announce(t('tree.announce.saved', { title }))
            close()
          }}
        />
      )}
      {dialog.kind === 'create' && (
        <CreateDialog
          kind={dialog.as}
          parent={item}
          model={model}
          onClose={close}
          onDone={(title) => {
            announce(t('tree.announce.created', { title }))
            close()
          }}
        />
      )}
      {dialog.kind === 'transition' && (
        <TransitionDialog
          node={item}
          to={dialog.to}
          today={today}
          onClose={close}
          onBlocked={(ids) => setDialog({ kind: 'blocked', ids })}
          onDone={() => {
            announce(t(`tree.announce.${dialog.to}`, { title: item.title }))
            close()
          }}
        />
      )}
      {dialog.kind === 'blocked' && (
        <BlockedDialog
          node={item}
          successorIds={dialog.ids}
          model={model}
          onClose={close}
          onDeleted={(title) => announce(t('tree.announce.deleted', { title }))}
          onOpen={openOutside}
          onRewire={(successor) => {
            close()
            onRewire(successor, item.id)
          }}
        />
      )}
      {dialog.kind === 'colour' && (
        <ColourDialog
          branch={item}
          onClose={close}
          onDone={(title) => {
            announce(t('tree.announce.saved', { title }))
            close()
          }}
        />
      )}
      {dialog.kind === 'delete' && (
        <DeleteDialog
          item={item}
          model={model}
          onClose={close}
          onOpen={openOutside}
          onDone={() => {
            announce(t('tree.announce.deleted', { title: item.title }))
            onClose()
          }}
        />
      )}
      {dialog.kind === 'date' && dateDialog(dialog.field)}
      {dialog.kind === 'picker' && picker(dialog.as)}
    </>
  )

  return wide ? (
    <>
      <aside
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        className="border-line bg-surface w-[340px] shrink-0 overflow-y-auto overscroll-contain border-l"
      >
        {body}
      </aside>
      {dialogs}
    </>
  ) : (
    <>
      <Sheet titleId={titleId} onClose={onClose} onKeyDown={onKeyDown}>
        {body}
      </Sheet>
      {dialogs}
    </>
  )
}

/**
 * The modal bottom sheet. Rendered straight into `body` with everything else there inert while it is open (as
 * `components/Dialog.tsx`), so focus and assistive technology cannot reach the shell header, the sidebar or the map.
 * The status region stays live so outcomes are still announced.
 */
function Sheet({
  titleId,
  onClose,
  onKeyDown,
  children,
}: {
  titleId: string
  onClose: () => void
  onKeyDown: (event: KeyboardEvent) => void
  children: ReactNode
}) {
  const overlay = useRef<HTMLDivElement>(null)
  useEffect(() => inertOutside(overlay.current), [])
  return createPortal(
    <div ref={overlay}>
      <div aria-hidden="true" className="fixed inset-0 z-10 bg-black/50" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onKeyDown={onKeyDown}
        className="bg-surface fixed inset-x-0 bottom-0 z-20 max-h-[85dvh] overflow-y-auto overscroll-contain rounded-t-2xl pb-[env(safe-area-inset-bottom)]"
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
