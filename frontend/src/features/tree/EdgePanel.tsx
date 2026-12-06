import { useId, useRef, type KeyboardEvent } from 'react'
import { useT } from '../../i18n'
import { Icon } from './Icon'
import type { Action } from './itemActions'
import type { TreeModel } from './model'
import type { TreeItem } from './queries'
import { ActionButton, ItemLink, PanelFrame } from './PanelFrame'

interface Props {
  from: TreeItem
  to: TreeItem
  model: TreeModel
  wide: boolean
  actions: Action[]
  /** Select an item and move the camera to it (the two names). */
  onGo: (item: TreeItem) => void
  onClose: () => void
  /** The Menu key or Shift+F10: open the context menu at a viewport point. */
  onMenu: (x: number, y: number) => void
}

/** The detail of a selected dependency arrow: from and to as links, and Delete. */
export function EdgePanel({ from, to, model, wide, actions, onGo, onClose, onMenu }: Props) {
  const t = useT()
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') onClose()
    else if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      event.preventDefault()
      const r = (heading.current ?? (event.target as Element)).getBoundingClientRect()
      onMenu(r.left, r.bottom)
    }
  }

  const end = (label: string, item: TreeItem) => (
    <section>
      <h3 className="text-muted mb-1 text-sm font-medium">{label}</h3>
      <div className="flex">
        <ItemLink item={item} model={model} t={t} onGo={onGo} />
      </div>
    </section>
  )

  return (
    <PanelFrame
      wide={wide}
      titleId={titleId}
      heading={heading}
      icon={<Icon name="dependency" />}
      kindName={t('tree.kind.edge')}
      title={t('tree.edge.name', { from: from.title, to: to.title })}
      closeLabel={t('tree.panel.close')}
      onClose={onClose}
      onKeyDown={onKeyDown}
    >
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <ActionButton key={a.id} action={a} />
        ))}
      </div>
      {end(t('tree.edge.from'), from)}
      {end(t('tree.edge.to'), to)}
    </PanelFrame>
  )
}
