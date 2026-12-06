import type { ReactNode } from 'react'

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="text-muted mb-2 px-1 text-sm font-medium">{title}</h2>
      <div className="bg-surface border-line divide-line divide-y rounded-xl border">{children}</div>
    </section>
  )
}

export function Row({ children }: { children: ReactNode }) {
  return <div className="flex min-h-11 items-center justify-between gap-3 px-4 py-2">{children}</div>
}

export const buttonClass =
  'min-h-11 rounded-xl px-4 text-base font-medium disabled:opacity-60 border border-line bg-surface text-fg enabled:hover:bg-surface-2 enabled:active:bg-surface-2'
export const primaryClass =
  'bg-accent text-accent-fg min-h-12 rounded-xl px-4 text-base font-semibold disabled:opacity-60'
export const dangerClass =
  'bg-danger text-danger-fg min-h-11 rounded-xl px-4 text-base font-semibold disabled:opacity-60'
