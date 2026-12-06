import { useT } from '../../i18n'
import { AddBranchDialog } from './BranchDialogs'
import { DeleteDialog } from './DeleteDialog'
import { CreateDialog, EditDialog } from './ItemForms'
import { Picker } from './Picker'
import { SuccessorDialog } from './SuccessorDialog'
import { BlockedDialog, ReopenDialog, TransitionDialog } from './StatusDialogs'
import type { TreeModel } from './model'
import { useCreateEdge, type TreeItem } from './queries'

type Transition = 'active' | 'done' | 'archived'
export type Dialog =
  | { kind: 'edit' }
  | { kind: 'addBranch' }
  | { kind: 'create'; as: 'node' | 'group' }
  | { kind: 'transition'; to: Transition }
  | { kind: 'blocked'; ids: string[] }
  | { kind: 'reopen' }
  | { kind: 'picker' }
  | { kind: 'successor' }
  | { kind: 'delete' }

interface Props {
  item: TreeItem
  dialog: Dialog
  setDialog: (dialog: Dialog | null) => void
  model: TreeModel
  today: string
  announce: (message: string) => void
  /** Go to an item (a blocking link of a report); the dialog closes first. */
  onOpen: (item: TreeItem) => void
  /** The item's panel has nothing left to show (deleted, or the root after a new branch). */
  onDismiss: () => void
  /** Set by "Rewire..." of the blocked archive: this node should replace its dependency on `rewireFrom`. */
  rewireFrom: string | undefined
  onRewire: (successor: TreeItem, fromId: string) => void
  onRewireDone: () => void
}

/** The dialog of an action on one item. It lives above the panel, so the context menu can open it for any item. */
export function ItemDialogs({
  item,
  dialog,
  setDialog,
  model,
  today,
  announce,
  onOpen,
  onDismiss,
  rewireFrom,
  onRewire,
  onRewireDone,
}: Props) {
  const t = useT()
  const createEdge = useCreateEdge()
  const close = () => setDialog(null)
  const openOutside = (other: TreeItem) => {
    close()
    onOpen(other)
  }

  switch (dialog.kind) {
    case 'edit':
      return (
        <EditDialog
          item={item}
          onClose={close}
          onDone={(title) => {
            announce(t('tree.announce.saved', { title }))
            close()
          }}
        />
      )
    case 'addBranch':
      return (
        <AddBranchDialog
          model={model}
          onClose={close}
          onDone={(title) => {
            announce(t('tree.announce.created', { title }))
            close()
            onDismiss()
          }}
        />
      )
    case 'create':
      return (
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
      )
    case 'transition':
      return (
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
      )
    case 'blocked':
      return (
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
      )
    case 'delete':
      return (
        <DeleteDialog
          item={item}
          model={model}
          onClose={close}
          onOpen={openOutside}
          onDone={() => {
            announce(t('tree.announce.deleted', { title: item.title }))
            onDismiss()
          }}
        />
      )
    case 'reopen':
      return (
        <ReopenDialog
          node={item}
          model={model}
          onClose={close}
          onDone={() => {
            announce(t('tree.announce.reopened', { title: item.title }))
            close()
          }}
        />
      )
    case 'picker': {
      const linked = new Set(model.predecessors(item).map((n) => n.id))
      const candidates = model.branches
        .flatMap((b) => model.descendants(b))
        .filter((n) => n.kind === 'node' && n.id !== item.id && !linked.has(n.id) && n.status !== 'archived')
      return (
        <Picker
          title={t('tree.picker.dependency', { title: item.title })}
          model={model}
          candidates={candidates}
          onClose={close}
          onPick={async (other) => {
            await createEdge.mutateAsync({ predecessorId: other.id, successorId: item.id })
            announce(t('tree.announce.edgeAdded'))
            if (rewireFrom) onRewireDone()
            close()
          }}
        />
      )
    }
    case 'successor':
      return <SuccessorDialog item={item} announce={announce} onClose={close} />
  }
}
