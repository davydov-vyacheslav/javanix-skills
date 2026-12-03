import type { TreeItem } from './queries'

export type NodeStatus = NonNullable<TreeItem['status']>

/** 16px status shape in the current text colour; the status text always accompanies it, so it is hidden from assistive tech. */
export function StatusIcon({ status }: { status: NodeStatus }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
      data-status={status}
    >
      {status === 'archived' ? (
        <>
          <rect x="2" y="2.5" width="12" height="11" rx="2" />
          <path d="M8 5.5v5M5.75 8.5 8 10.75l2.25-2.25" />
        </>
      ) : (
        <circle cx="8" cy="8" r="6.25" />
      )}
      {status === 'active' && <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" stroke="none" />}
      {status === 'done' && <path d="m5 8.25 2.25 2.25L11 6" />}
    </svg>
  )
}
