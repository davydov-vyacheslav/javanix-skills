import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { inertOutside } from '@javanix-portal/widgets'

const PLACE = {
  bottom: 'inset-x-0 bottom-0 max-h-[85dvh] rounded-t-2xl pb-[env(safe-area-inset-bottom)]',
  left: 'inset-y-0 left-0 w-[min(20rem,85vw)] pl-[env(safe-area-inset-left)] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]',
}

/**
 * A modal sheet from the bottom (the detail) or the left (the branch list on narrow screens). Rendered straight
 * into `body` with everything else there inert while it is open (as `components/Dialog.tsx`), so focus and assistive
 * technology cannot reach the shell header, the sidebar or the map. The status region stays live so outcomes are
 * still announced.
 */
export function Sheet({
  from,
  titleId,
  label,
  onClose,
  onKeyDown,
  children,
}: {
  from: keyof typeof PLACE
  /** The heading inside the sheet that names it, or `label` when it has none. */
  titleId?: string
  label?: string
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
        aria-label={label}
        onKeyDown={onKeyDown}
        className={`bg-surface fixed z-20 overflow-y-auto overscroll-contain ${PLACE[from]}`}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
