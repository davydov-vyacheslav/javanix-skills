import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { errorKey } from '../../api/problems'
import { useLocale, useT } from '../../i18n'
import { formatDay } from '../../i18n/format'
import { Icon } from './Icon'
import type { Dialog } from './ItemDialogs'
import { buttonTone, itemActions, rowHover } from './itemActions'
import { kindOf, type TreeModel } from './model'
import { isOverdue, pathOf, statusText } from './nodeText'
import { ActionButton, ItemLink, KindIcon, PanelFrame } from './PanelFrame'
import { useDeleteEdge, type Edge, type TreeItem } from './queries'
import { StatusIcon } from './StatusIcon'

interface Props {
  item: TreeItem
  model: TreeModel
  today: string
  /** Side panel from 1024px, bottom sheet below. */
  wide: boolean
  /** Select an item and move the camera to it (a link in the panel). */
  onGo: (item: TreeItem) => void
  /** Select the edge of a dependency row. */
  onSelectEdge: (edge: Edge) => void
  onClose: () => void
  /** Open the dialog of an action on this item. */
  onOpen: (dialog: Dialog) => void
  /** Outcome text for the status region. */
  announce: (message: string) => void
  /** Set by "Rewire..." of the blocked archive: this node should replace its dependency on `rewireFrom`. */
  rewireFrom: string | undefined
  /** The rewire is finished (the new dependency is added or the old one removed). */
  onRewireDone: () => void
}

const isClosed = (item: TreeItem) => item.status === 'done' || item.status === 'archived'
const iconButton = `${buttonTone.neutral} flex size-11 shrink-0 items-center justify-center rounded-xl border disabled:opacity-60`

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 py-1">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  )
}

/** The one layout of the detail of a root, branch, group or task: header, toolbar, then the body of its kind. */
export function DetailPanel({
  item,
  model,
  today,
  wide,
  onGo,
  onSelectEdge,
  onClose,
  onOpen,
  announce,
  rewireFrom,
  onRewireDone,
}: Props) {
  const t = useT()
  const locale = useLocale()
  const titleId = useId()
  const reopenHintId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  // tied to the item it happened on, so it disappears when the selection moves
  const [edgeFailure, setEdgeFailure] = useState<{ id: string; message: string } | null>(null)
  const edgeError = edgeFailure?.id === item.id ? edgeFailure.message : null
  const deleteEdge = useDeleteEdge()
  const day = (value: string) => formatDay(value, locale, today)

  const kind = kindOf(model, item)
  const actions = itemActions(item, { t, model, open: onOpen })
  const kindName = kind === 'root' ? t('tree.root') : t(`tree.kind.${kind}`)
  const closed = isClosed(item)
  const reopenBlock = actions.find((a) => a.id === 'reopen')?.disabled
  const overdue = isOverdue(item, today)
  const unfinished = model.predecessors(item).filter((p) => p.status !== 'done')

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

  const dependencies = (direction: 'dependency' | 'dependent', items: TreeItem[]) => {
    const add = actions.find((a) => a.id === (direction === 'dependency' ? 'addDependency' : 'addDependent'))
    return (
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
              const label = t(direction === 'dependency' ? 'tree.edge.removeDependency' : 'tree.edge.removeDependent', {
                title: other.title,
              })
              return (
                <li key={other.id} className={other.id === rewireFrom ? 'outline-accent outline-2' : undefined}>
                  <div className="flex items-center gap-1">
                    <ItemLink item={other} model={model} t={t} onGo={onGo} />
                    <button
                      type="button"
                      aria-label={t('tree.edge.open', { from: predecessor.title, to: successor.title })}
                      title={t('tree.edge.open', { from: predecessor.title, to: successor.title })}
                      className={iconButton}
                      onClick={() => onSelectEdge({ predecessorId: predecessor.id, successorId: successor.id })}
                    >
                      <Icon name={direction} />
                    </button>
                    <button
                      type="button"
                      disabled={deleteEdge.isPending}
                      aria-label={label}
                      title={t('tree.edge.remove')}
                      className={iconButton}
                      onClick={() => void removeEdge(predecessor, successor)}
                    >
                      <Icon name="close" />
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        {/* an archived task has no add-dependent action: nothing depends on it */}
        {add && (
          <div className="mt-2">
            <ActionButton action={add} text />
          </div>
        )}
      </section>
    )
  }

  /** A started/done/archived row; always read-only (a terminal task's dates change only through Reopen). */
  const dateRow = (label: string, value: string | null) =>
    value && (
      <Row label={label}>
        <span>{day(value)}</span>
      </Row>
    )

  const contains = (children: TreeItem[]) => (
    <section>
      <h3 className="text-muted mb-1 text-sm font-medium">{t('tree.contains')}</h3>
      {children.length === 0 ? (
        <p className="text-muted min-h-11 py-2">{t('tree.none')}</p>
      ) : (
        <ul className="divide-line divide-y">
          {children.map((child) => (
            <li key={child.id} className="flex">
              <ItemLink item={child} model={model} t={t} onGo={onGo} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )

  /** Active tasks, overdue first, then by deadline (none last). */
  const inProgress = () => {
    const active = model.branches
      .flatMap((b) => model.descendants(b))
      .filter((n) => n.status === 'active')
      .sort(
        (a, b) =>
          Number(isOverdue(b, today)) - Number(isOverdue(a, today)) ||
          (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999') ||
          a.title.localeCompare(b.title, locale),
      )
    return (
      <section>
        <h3 className="text-muted mb-1 text-sm font-medium">{t('tree.inProgress')}</h3>
        {active.length === 0 ? (
          <p className="text-muted min-h-11 py-2">{t('tree.inProgress.empty')}</p>
        ) : (
          <ul className="divide-line divide-y">
            {active.map((node) => (
              <li key={node.id}>
                <button
                  type="button"
                  className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-1 py-1 text-left ${rowHover}`}
                  onClick={() => onGo(node)}
                >
                  <StatusIcon status="active" />
                  <span className="min-w-0 flex-1">
                    <span className="block break-words">{node.title}</span>
                    <span className="text-muted block text-sm break-words">{pathOf(model, node)}</span>
                  </span>
                  {node.deadline && (
                    <span className={`shrink-0 text-sm ${isOverdue(node, today) ? 'text-danger' : 'text-muted'}`}>
                      {isOverdue(node, today) && `! ${t('tree.overdue')} `}
                      {day(node.deadline)}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    )
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose()
  }

  return (
    <PanelFrame
      wide={wide}
      titleId={titleId}
      heading={heading}
      icon={<KindIcon kind={kind} item={item} />}
      kindName={kindName}
      title={kind === 'root' ? t('tree.root') : item.title}
      closeLabel={t('tree.panel.close')}
      onClose={onClose}
      onKeyDown={onKeyDown}
    >
      <div className="flex flex-wrap gap-2">
        {actions
          .filter((a) => !a.section)
          .map((a) => (
            <ActionButton
              key={a.id}
              action={a}
              describedBy={a.id === 'reopen' && reopenBlock ? reopenHintId : undefined}
            />
          ))}
      </div>
      {kind === 'task' ? (
        <>
          <p className="flex items-center gap-2">
            <StatusIcon status={item.status ?? 'not_started'} />
            {statusText(t, item)}
          </p>
          {item.status === 'not_started' && unfinished.length > 0 && (
            <p className="text-muted">
              {t('tree.waitingFor')}{' '}
              {unfinished.map((p, i) => (
                <span key={p.id}>
                  {i > 0 && ', '}
                  <button
                    type="button"
                    className="text-accent hover:bg-accent-soft active:bg-accent-soft inline-flex min-h-11 min-w-11 items-center rounded-lg px-1 underline"
                    onClick={() => onGo(p)}
                  >
                    {p.title}
                  </button>
                </span>
              ))}
            </p>
          )}
          {closed && <p className="text-muted">{t('tree.closedNote')}</p>}
          {reopenBlock && (
            <p id={reopenHintId} className="text-muted">
              {reopenBlock}
            </p>
          )}
          <dl className="divide-line divide-y">
            {item.deadline && (
              <Row label={t('tree.row.deadline')}>
                <span className={overdue ? 'text-danger' : undefined}>
                  {day(item.deadline)}
                  {overdue && `, ${t('tree.overdue')}`}
                </span>
              </Row>
            )}
            {dateRow(t('tree.row.started'), item.startedOn)}
            {dateRow(t('status.done'), item.completedOn)}
            {dateRow(t('status.archived'), item.archivedOn)}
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
      ) : (
        <>
          {contains(kind === 'root' ? model.branches : model.children(item))}
          {kind === 'root' && inProgress()}
        </>
      )}
    </PanelFrame>
  )
}
