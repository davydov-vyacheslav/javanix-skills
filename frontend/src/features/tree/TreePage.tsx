import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { errorKey } from '../../api/problems'
import { Link } from '../../components/Link'
import { useT } from '../../i18n'
import { useShell } from '../shell/useShell'
import { BranchList } from './BranchList'
import { pathTo } from './Crumbs'
import { branchNav, useBranchNav } from './branchNav'
import { DetailPanel } from './DetailPanel'
import { edgeActions } from './edgeActions'
import { EdgeDeleteDialog } from './EdgeDeleteDialog'
import { EdgePanel } from './EdgePanel'
import { Icon } from './Icon'
import { ItemDialogs, type Dialog } from './ItemDialogs'
import { itemActions } from './itemActions'
import { ItemMenu } from './ItemMenu'
import { rewirePlan } from './connect'
import { buildModel, edgeKey, edgeOf } from './model'
import { useCreateEdge, useMoveEdge, useTree, type Edge, type TreeItem } from './queries'
import { Sheet } from './Sheet'
import { useAnnouncer, useSelection, useToday, useWide } from './state'
import { TreeMap } from './TreeMap'

// the phone frame pads the safe areas itself; in the shell the header owns the top and this region the bottom and right
const PHONE = 'flex h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col'
const IN_SHELL =
  'box-border flex h-[calc(100dvh-var(--pw-header-h,3.5rem)-env(safe-area-inset-top))] flex-col overflow-hidden overscroll-none pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)]'
const toolButton = 'border-line bg-surface text-fg min-h-11 rounded-xl border px-4'

/** The tree screen: header, branch list, the radial map, and the detail of the selection. */
export function TreePage({ timeZone }: { timeZone: string | undefined }) {
  const t = useT()
  const tree = useTree()
  const createEdge = useCreateEdge()
  const moveEdge = useMoveEdge()
  const wide = useWide()
  const inShell = useShell()
  const { itemId: selectedId, edge: edgeParam, selectItem: select, selectEdge } = useSelection()
  const model = useMemo(() => (tree.data ? buildModel(tree.data) : undefined), [tree.data])
  const selected = selectedId ? model?.itemById(selectedId) : undefined
  const selectedEdge = edgeParam && model ? edgeOf(model, edgeParam) : undefined
  // the status region says the latest outcome of a tree operation
  const [message, announce] = useAnnouncer()
  // the guided replacement of a dependency after a blocked archive (not the dragging of an arrow's end)
  const [rewire, setRewire] = useState<{ nodeId: string; fromId: string } | null>(null)
  // the dialog of an action and the context menu are about an item that need not be the selected one
  const [dialog, setDialog] = useState<{ itemId: string; dialog: Dialog } | null>(null)
  const [menu, setMenu] = useState<{ itemId: string; x: number; y: number; from: HTMLElement | null } | null>(null)
  // the same for an arrow: its menu and its delete confirmation
  const [edgeMenu, setEdgeMenu] = useState<{ edge: Edge; x: number; y: number; from: HTMLElement | null } | null>(null)
  const [edgeDialog, setEdgeDialog] = useState<Edge | null>(null)
  // the camera moves to an item on a new request (a new object, also for the same item); `focusId` is where it went
  const [goto, setGoto] = useState<{ id: string } | null>(null)
  const [focusId, setFocusId] = useState<string | null>(null)
  // without the shell's sidebar the branch list is a column on a wide screen and a drawer below it, until toggled
  const [listState, setListState] = useState<boolean | null>(null)
  const listOpen = !inShell && (listState ?? wide)
  // the user's zone decides what "today" and "overdue" mean; nothing is shown before it is known
  const today = useToday(timeZone)
  if (rewire && rewire.nodeId !== selectedId) setRewire(null)

  /** Move the camera to an item; `open` also selects it (on a phone the sheet would cover the map). */
  const goTo = (item: TreeItem, open = true) => {
    setGoto({ id: item.id })
    setFocusId(item.id)
    announce(t('tree.announce.went', { title: item.parentId === null ? t('tree.root') : item.title }))
    if (open) select(item)
  }
  // opening a menu selects its object, like a click; on a phone selecting opens the sheet over the map, so there the
  // object is only emphasised on the map while the menu is open
  const openMenu = (item: TreeItem, x: number, y: number) => {
    const from = document.activeElement as HTMLElement | null
    setEdgeMenu(null)
    if (wide && selectedId !== item.id) select(item)
    // the Menu key also fires a contextmenu event: the menu that is open for the item stays where it is
    setMenu((m) => (m?.itemId === item.id ? m : { itemId: item.id, x, y, from }))
  }
  const openEdgeMenu = (edge: Edge, x: number, y: number) => {
    const from = document.activeElement as HTMLElement | null
    setMenu(null)
    if (wide && edgeParam !== edgeKey(edge)) selectEdge(edge)
    setEdgeMenu((m) => (m && edgeKey(m.edge) === edgeKey(edge) ? m : { edge, x, y, from }))
  }
  const moveEnd = async (edge: Edge, end: 'start' | 'end', targetId: string) => {
    const plan = rewirePlan(edge, end, targetId)
    if (!plan || !model) return
    await moveEdge.mutateAsync(plan)
    selectEdge(plan.add)
    announce(
      t('tree.announce.edgeMoved', {
        from: model.itemById(plan.add.predecessorId)?.title ?? '',
        to: model.itemById(plan.add.successorId)?.title ?? '',
      }),
    )
  }
  const crumbItem = selected ?? (focusId ? model?.itemById(focusId) : undefined)
  const currentBranchId = crumbItem && model?.effectiveBranch(crumbItem)?.id

  // the shell's sidebar sends the camera to a branch and shows the branch the screen is in
  const { request } = useBranchNav()
  useEffect(() => {
    const item = request && model?.itemById(request.id)
    if (!item) return
    // an external request is served once: it moves the camera, and `goTo` selects through the URL
    // eslint-disable-next-line react-hooks/set-state-in-effect
    goTo(item, wide)
    branchNav.served()
    // only a new request counts, not a new closure
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, model])
  // the sidebar's current entry: the root while the screen is at the root, else the branch
  const navCurrentId = crumbItem && (crumbItem.parentId === null ? crumbItem.id : currentBranchId)
  useEffect(() => {
    branchNav.setCurrent(navCurrentId ?? null)
    return () => branchNav.setCurrent(null)
  }, [navCurrentId])
  const dialogItem = dialog && model?.itemById(dialog.itemId)
  const menuItem = menu && model?.itemById(menu.itemId)
  const edgeMenuItems = edgeMenu && model && edgeOf(model, edgeKey(edgeMenu.edge))
  const edgeDialogItems = edgeDialog && model && edgeOf(model, edgeKey(edgeDialog))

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
        <button
          type="button"
          className={toolButton}
          onClick={() => model.root && setDialog({ itemId: model.root.id, dialog: { kind: 'addBranch' } })}
        >
          {t('tree.addBranch')}
        </button>
      </div>
    )
  else {
    const sheet = (selected || selectedEdge) && !wide
    const deleteEdge = () => setEdgeDialog(selectedEdge?.edge ?? null)
    const branches = (
      <BranchList
        model={model}
        today={today}
        currentId={currentBranchId}
        onGo={(branch) => {
          goTo(branch, wide)
          if (!wide) setListState(false)
        }}
      />
    )
    content = (
      <div className="flex min-h-0 flex-1">
        {listOpen && wide && (
          <div className="border-line bg-surface w-56 shrink-0 overflow-y-auto overscroll-contain border-r">
            {branches}
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <TreeMap
            model={model}
            today={today}
            selectedId={selected?.id ?? null}
            selectedEdge={selectedEdge ? edgeKey(selectedEdge.edge) : null}
            emphasis={{
              id: !wide && menuItem ? menuItem.id : null,
              edge: !wide && edgeMenu ? edgeKey(edgeMenu.edge) : null,
            }}
            sheet={sheet === true}
            goto={goto}
            onMenu={openMenu}
            onSelect={select}
            onSelectEdge={selectEdge}
            onEdgeMenu={openEdgeMenu}
            onMoveEdge={moveEnd}
            onConnect={async (predecessorId, successorId) => {
              await createEdge.mutateAsync({ predecessorId, successorId })
              announce(t('tree.announce.edgeAdded'))
            }}
            onAdd={(fromId) => setDialog({ itemId: fromId, dialog: { kind: 'successor' } })}
            path={crumbItem ? pathTo(model, crumbItem) : []}
            compact={!inShell}
            onGo={(item) => goTo(item, wide)}
            list={inShell ? undefined : { open: listOpen, onToggle: () => setListState(!listOpen) }}
          />
        </div>
        {selected && (
          <DetailPanel
            key={selected.id}
            item={selected}
            model={model}
            today={today}
            wide={wide}
            onGo={goTo}
            onSelectEdge={selectEdge}
            onClose={() => select(null)}
            onOpen={(d) => setDialog({ itemId: selected.id, dialog: d })}
            announce={announce}
            onRewireDone={() => setRewire(null)}
            rewireFrom={rewire?.nodeId === selected.id ? rewire.fromId : undefined}
          />
        )}
        {selectedEdge && (
          <EdgePanel
            key={edgeParam}
            from={selectedEdge.from}
            to={selectedEdge.to}
            model={model}
            wide={wide}
            actions={edgeActions({ t, onDelete: deleteEdge })}
            onGo={goTo}
            onClose={() => selectEdge(null)}
            onMenu={(x, y) => openEdgeMenu(selectedEdge.edge, x, y)}
          />
        )}
        {listOpen && !wide && (
          <Sheet
            from="left"
            label={t('tree.list.title')}
            onClose={() => setListState(false)}
            onKeyDown={(event: KeyboardEvent) => event.key === 'Escape' && setListState(false)}
          >
            <div className="flex justify-end px-2 pt-2">
              <button
                type="button"
                aria-label={t('tree.panel.close')}
                title={t('tree.panel.close')}
                className="border-line bg-surface text-fg hover:bg-surface-2 active:bg-surface-2 flex size-11 items-center justify-center rounded-xl border"
                onClick={() => setListState(false)}
              >
                <Icon name="close" />
              </button>
            </div>
            {branches}
          </Sheet>
        )}
        {edgeMenu && edgeMenuItems && (
          <ItemMenu
            key={`${edgeKey(edgeMenu.edge)}:${edgeMenu.x}:${edgeMenu.y}`}
            label={t('tree.menu.label', {
              title: t('tree.edge.name', { from: edgeMenuItems.from.title, to: edgeMenuItems.to.title }),
            })}
            info={t('tree.edge.name', { from: edgeMenuItems.from.title, to: edgeMenuItems.to.title })}
            actions={edgeActions({ t, onDelete: () => setEdgeDialog(edgeMenu.edge) })}
            from={edgeMenu.from}
            x={edgeMenu.x}
            y={edgeMenu.y}
            onClose={() => setEdgeMenu(null)}
          />
        )}
        {menu && menuItem && (
          <ItemMenu
            key={`${menu.itemId}:${menu.x}:${menu.y}`}
            label={t('tree.menu.label', { title: menuItem.parentId === null ? t('tree.root') : menuItem.title })}
            actions={itemActions(menuItem, {
              t,
              model,
              open: (d) => setDialog({ itemId: menuItem.id, dialog: d }),
            })}
            from={menu.from}
            x={menu.x}
            y={menu.y}
            onClose={() => setMenu(null)}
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
      {model && dialog && dialogItem && (
        <ItemDialogs
          item={dialogItem}
          dialog={dialog.dialog}
          setDialog={(d) => setDialog(d && { itemId: dialog.itemId, dialog: d })}
          model={model}
          today={today!}
          announce={announce}
          onOpen={goTo}
          onDismiss={() => {
            setDialog(null)
            if (selectedId === dialog.itemId) select(null)
          }}
          rewireFrom={rewire?.nodeId === dialog.itemId ? rewire.fromId : undefined}
          onRewire={(successor, fromId) => {
            setRewire({ nodeId: successor.id, fromId })
            goTo(successor)
          }}
          onRewireDone={() => setRewire(null)}
        />
      )}
      {model && edgeDialog && edgeDialogItems && (
        <EdgeDeleteDialog
          from={edgeDialogItems.from}
          to={edgeDialogItems.to}
          onClose={() => setEdgeDialog(null)}
          onDone={(edge) => {
            announce(t('tree.announce.edgeRemoved'))
            setEdgeDialog(null)
            if (edgeParam === edgeKey(edge)) selectEdge(null)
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
