import { kindOf, type TreeModel } from './model'
import type { Dialog } from './ItemDialogs'
import type { IconName } from './Icon'
import type { T } from './nodeText'
import type { TreeItem } from './queries'

export interface Action {
  id: string
  label: string
  icon: IconName
  run: () => void
  /** Why the action is unavailable right now. */
  disabled?: string
  /** Colour cue next to the icon and label: green for adding, red for deleting. */
  tone?: 'add' | 'danger'
  /** Lives in a section of the panel (the dependency lists), not in its toolbar; the menu has every action. */
  section?: boolean
}

/**
 * Hover and pressed backgrounds are `surface-2` or a tint of the tone. Tailwind's `hover:` already sits inside
 * `@media (hover: hover)`, so nothing sticks on touch; `active:` is the pressed state a finger sees.
 */
export const buttonTone = {
  neutral: 'border-line bg-surface text-fg enabled:hover:bg-surface-2 enabled:active:bg-surface-2',
  add: 'border-success bg-surface text-success enabled:hover:bg-success/10 enabled:active:bg-success/10',
  danger: 'border-danger bg-surface text-danger enabled:hover:bg-danger/10 enabled:active:bg-danger/10',
}
export const menuTone = {
  neutral: 'enabled:hover:bg-surface-2 enabled:active:bg-surface-2',
  add: 'text-success enabled:hover:bg-success/10 enabled:active:bg-success/10',
  danger: 'text-danger enabled:hover:bg-danger/10 enabled:active:bg-danger/10',
}
/** A row or link that only changes its background. */
export const rowHover = 'hover:bg-surface-2 active:bg-surface-2'

/**
 * The actions of one item, in the order of the toolbar and the context menu. Both render this list, so a rule
 * (what a kind offers, when Start is blocked) exists once. Deletion always asks for confirmation in its dialog.
 */
export function itemActions(
  item: TreeItem,
  { t, model, open }: { t: T; model: TreeModel; open: (dialog: Dialog) => void },
): Action[] {
  const kind = kindOf(model, item)
  const act = (id: string, label: string, icon: IconName, dialog: Dialog, more: Partial<Action> = {}): Action => ({
    id,
    label,
    icon,
    run: () => open(dialog),
    ...more,
  })
  const remove = act('delete', t('tree.action.delete'), 'trash', { kind: 'delete' }, { tone: 'danger' })
  const edit = act('edit', t('tree.edit'), 'edit', { kind: 'edit' })

  if (kind === 'root')
    return [act('addBranch', t('tree.addBranch'), 'addBranch', { kind: 'addBranch' }, { tone: 'add' })]
  if (kind !== 'task')
    return [
      act('addNode', t('tree.addNode'), 'addNode', { kind: 'create', as: 'node' }, { tone: 'add' }),
      act('addGroup', t('tree.addGroup'), 'addGroup', { kind: 'create', as: 'group' }, { tone: 'add' }),
      edit,
      remove,
    ]

  const unfinished = model.predecessors(item).filter((p) => p.status !== 'done')
  // a started successor depends on this task being finished: reopening is refused while there is one
  const started = model.successors(item).filter((s) => s.status !== 'not_started')
  const status: Action[] =
    item.status === 'not_started'
      ? [
          act(
            'start',
            t('tree.action.start'),
            'play',
            { kind: 'transition', to: 'active' },
            {
              disabled:
                unfinished.length > 0
                  ? `${t('tree.waitingFor')} ${unfinished.map((p) => p.title).join(', ')}`
                  : undefined,
            },
          ),
        ]
      : item.status === 'active'
        ? [
            act('done', t('tree.action.done'), 'check', { kind: 'transition', to: 'done' }),
            act('archive', t('tree.action.archive'), 'archive', { kind: 'transition', to: 'archived' }),
          ]
        : [
            act(
              'reopen',
              t('tree.action.reopen'),
              'reopen',
              { kind: 'reopen' },
              {
                disabled:
                  started.length > 0
                    ? `${t('tree.reopen.blockedBy')} ${started.map((s) => s.title).join(', ')}`
                    : undefined,
              },
            ),
          ]
  return [
    ...status,
    edit,
    remove,
    act('addDependency', t('tree.edge.add'), 'dependency', { kind: 'picker' }, { section: true, tone: 'add' }),
    // nothing depends on an archived task
    ...(item.status === 'archived'
      ? []
      : [
          act(
            'addDependent',
            t('tree.edge.addDependent'),
            'dependent',
            { kind: 'successor' },
            { section: true, tone: 'add' },
          ),
        ]),
  ]
}
