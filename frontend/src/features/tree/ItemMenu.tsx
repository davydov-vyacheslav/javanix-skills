import { useEffect, useRef, type KeyboardEvent } from 'react'
import { Icon } from './Icon'
import { menuTone, type Action } from './itemActions'

export const MENU_W = 240
const ROW = 44

interface Props {
  label: string
  /** Read-only context shown above the actions (not an item). */
  info?: string
  actions: Action[]
  /** Viewport point the menu opens at; it is kept inside the viewport. */
  x: number
  y: number
  /** Where focus goes back to; selecting the object may have moved it to its panel meanwhile. */
  from: HTMLElement | null
  onClose: () => void
}

/**
 * The context menu of an item: right click, long press, the Menu key and Shift+F10. A plain popover of buttons
 * (rows of 44px): focus moves into it, arrows move between the rows, Escape, Tab or a press outside close it, and
 * focus goes back to where it came from. Rendered where its trigger is, so a modal sheet does not make it inert.
 */
export function ItemMenu({ label, info, actions, x, y, from, onClose }: Props) {
  const menu = useRef<HTMLDivElement>(null)
  const left = Math.max(8, Math.min(x, window.innerWidth - MENU_W - 8))
  const top = Math.max(8, Math.min(y, window.innerHeight - (actions.length + (info ? 1 : 0)) * ROW - 24))

  useEffect(() => {
    const rows = menu.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')
    rows[0]?.focus()
    const outside = (event: Event) => {
      const target = event.target as Element
      if (!menu.current?.contains(target)) onClose()
    }
    document.addEventListener('pointerdown', outside, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      if (from?.isConnected) from.focus({ preventScroll: true })
    }
    // opened once per mount: the parent remounts it for another item or position
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onKeyDown = (event: KeyboardEvent) => {
    const { key } = event
    if (key === 'Escape' || key === 'Tab') {
      // Escape must not also close the sheet or the panel around the menu
      event.stopPropagation()
      if (key === 'Escape') event.preventDefault()
      onClose()
      return
    }
    const rows = [...menu.current!.querySelectorAll<HTMLElement>('button:not(:disabled)')]
    const at = rows.indexOf(document.activeElement as HTMLElement)
    const next =
      key === 'ArrowDown'
        ? rows[(at + 1) % rows.length]
        : key === 'ArrowUp'
          ? rows[(at - 1 + rows.length) % rows.length]
          : key === 'Home'
            ? rows[0]
            : key === 'End'
              ? rows[rows.length - 1]
              : undefined
    if (next) {
      event.preventDefault()
      next.focus()
    }
  }

  return (
    <div
      ref={menu}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
      onContextMenu={(event) => event.preventDefault()}
      className="border-line bg-surface text-fg fixed z-30 rounded-xl border py-1"
      style={{ left, top, width: MENU_W }}
    >
      {info && (
        <div role="presentation" className="text-muted border-line mb-1 min-h-11 border-b px-4 py-2.5 text-sm">
          {info}
        </div>
      )}
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          role="menuitem"
          disabled={action.disabled !== undefined}
          title={action.disabled}
          onClick={() => {
            onClose()
            action.run()
          }}
          data-tone={action.tone}
          className={`flex min-h-11 w-full items-center gap-3 px-4 text-left disabled:opacity-60 ${menuTone[action.tone ?? 'neutral']}`}
        >
          <Icon name={action.icon} />
          {action.label}
        </button>
      ))}
    </div>
  )
}
