import type { ReactNode } from 'react'

const KIND = {
  root: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  branch: <rect x="2.5" y="8" width="19" height="8" rx="4" />,
  group: <rect x="3.5" y="3.5" width="17" height="17" rx="3" strokeDasharray="3 3" />,
  node: <circle cx="12" cy="12" r="7" />,
} satisfies Record<string, ReactNode>

/** The kind shape shrunk into the lower left with a plus above it: an "add child" action. */
const adding = (kind: keyof typeof KIND): ReactNode => (
  <>
    <g transform="translate(-1 5) scale(0.75)">{KIND[kind]}</g>
    <path d="M19 2v8M15 6h8" />
  </>
)

const SHAPES = {
  ...KIND,
  addBranch: adding('branch'),
  addGroup: adding('group'),
  addNode: adding('node'),
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  play: <path d="M8 5l11 7-11 7z" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  reopen: <path d="M4 4v6h6M5.6 15a8 8 0 1 0 1.2-7.6L4 10" />,
  archive: <path d="M3 5h18v4H3zM5 9v10h14V9M10 13h4" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  next: <path d="M9 5l7 7-7 7" />,
  list: <path d="M4 6h16M4 12h16M4 18h16" />,
  dependency: <path d="M4 12h9M10 8l4 4-4 4M20 5v14" />,
  dependent: <path d="M4 5v14M11 12h9M17 8l4 4-4 4" />,
} satisfies Record<string, ReactNode>

export type IconName = keyof typeof SHAPES

/** A stroke icon (20px unless sized) in the current text colour; always decoration, the button carries the name. */
export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      {SHAPES[name]}
    </svg>
  )
}
