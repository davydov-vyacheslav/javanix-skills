import type { SVGProps } from 'react'

const stroke: SVGProps<SVGSVGElement> = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
}

/** A root circle above two child circles joined by an elbow. */
export const TreeIcon = () => (
  <svg {...stroke}>
    <circle cx="12" cy="5.5" r="2.5" />
    <circle cx="6" cy="18.5" r="2.5" />
    <circle cx="18" cy="18.5" r="2.5" />
    <path d="M12 8v3.5M12 11.5H6V16M12 11.5h6V16" />
  </svg>
)

export const GearIcon = () => (
  <svg {...stroke}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" />
  </svg>
)

/** Interim brand mark (the root ring with three spokes); the PWA icon file replaces it in phase 4. */
export const BrandMark = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="text-accent">
    <circle cx="14" cy="14" r="5" stroke="currentColor" strokeWidth="2" />
    <path d="M14 9V4M18.3 16.5l4.3 2.5M9.7 16.5 5.4 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <circle cx="14" cy="3.5" r="1.8" fill="currentColor" />
    <circle cx="23.5" cy="19.5" r="1.8" fill="currentColor" />
    <circle cx="4.5" cy="19.5" r="1.8" fill="currentColor" />
  </svg>
)
