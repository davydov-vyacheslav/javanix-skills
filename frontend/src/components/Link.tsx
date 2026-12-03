import type { ReactNode } from 'react'
import { navigate } from '../router'

/** In-app link: a real anchor (so it can be opened in a new tab) that navigates without a reload on a plain click. */
export function Link({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={to}
      className={className}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        navigate(to)
      }}
    >
      {children}
    </a>
  )
}
