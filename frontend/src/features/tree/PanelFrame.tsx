import { useEffect, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { Icon } from './Icon'
import { buttonTone, rowHover, type Action } from './itemActions'
import { kindOf, type ItemKind, type TreeModel } from './model'
import { statusText } from './nodeText'
import type { T } from './nodeText'
import type { TreeItem } from './queries'
import { Sheet } from './Sheet'
import { StatusIcon } from './StatusIcon'

/** One action as a button: icon only with the name as label and tooltip, or icon and text where `text` is set. */
export function ActionButton({ action, text, describedBy }: { action: Action; text?: boolean; describedBy?: string }) {
  return (
    <button
      type="button"
      disabled={action.disabled !== undefined}
      aria-label={text ? undefined : action.label}
      aria-describedby={describedBy}
      title={action.label}
      data-tone={action.tone}
      className={`${buttonTone[action.tone ?? 'neutral']} ${text ? 'gap-2 px-4 text-base font-medium' : 'size-11 shrink-0 justify-center'} flex min-h-11 items-center rounded-xl border disabled:opacity-60`}
      onClick={action.run}
    >
      <Icon name={action.icon} />
      {text && action.label}
    </button>
  )
}

export function KindIcon({ kind, item }: { kind: ItemKind; item: TreeItem }) {
  return kind === 'task' ? <StatusIcon status={item.status ?? 'not_started'} /> : <Icon name={kind} />
}

/** A row that selects the item and moves the camera to it. */
export function ItemLink({
  item,
  model,
  t,
  onGo,
}: {
  item: TreeItem
  model: TreeModel
  t: T
  onGo: (item: TreeItem) => void
}) {
  return (
    <button
      type="button"
      className={`flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-1 py-1 text-left ${rowHover}`}
      onClick={() => onGo(item)}
    >
      <KindIcon kind={kindOf(model, item)} item={item} />
      <span className="min-w-0 flex-1 break-words">{item.title}</span>
      {item.kind === 'node' && <span className="text-muted shrink-0 text-sm">{statusText(t, item)}</span>}
    </button>
  )
}

interface FrameProps {
  /** Side panel from 1024px, bottom sheet below. */
  wide: boolean
  titleId: string
  heading: RefObject<HTMLHeadingElement | null>
  /** The kind icon of the header; its name is the tooltip and the accessible name (touch has no hover). */
  icon: ReactNode
  kindName: string
  title: string
  closeLabel: string
  onClose: () => void
  onKeyDown: (event: KeyboardEvent) => void
  children: ReactNode
}

/** The chrome of every panel: header with kind icon, title and close button, in a side panel or a bottom sheet. */
export function PanelFrame({
  wide,
  titleId,
  heading,
  icon,
  kindName,
  title,
  closeLabel,
  onClose,
  onKeyDown,
  children,
}: FrameProps) {
  // a new selection (also a jump from a dependency list) moves focus to the panel; the panels are keyed by selection
  useEffect(() => heading.current?.focus(), [heading])
  const body = (
    <div>
      <header className="border-line border-b p-4">
        <div className="flex items-start gap-2">
          <span role="img" aria-label={kindName} title={kindName} className="flex min-h-7 items-center">
            {icon}
          </span>
          <h2
            id={titleId}
            ref={heading}
            tabIndex={-1}
            className="min-w-0 flex-1 text-xl font-semibold break-words outline-none"
          >
            {title}
          </h2>
          <button
            type="button"
            aria-label={closeLabel}
            title={closeLabel}
            className="text-muted enabled:hover:bg-surface-2 enabled:active:bg-surface-2 -mt-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full"
            onClick={onClose}
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      </header>
      <div className="space-y-4 p-4">{children}</div>
    </div>
  )
  return wide ? (
    <aside
      aria-labelledby={titleId}
      onKeyDown={onKeyDown}
      className="border-line bg-surface w-[340px] shrink-0 overflow-y-auto overscroll-contain border-l"
    >
      {body}
    </aside>
  ) : (
    <Sheet from="bottom" titleId={titleId} onClose={onClose} onKeyDown={onKeyDown}>
      {body}
    </Sheet>
  )
}
