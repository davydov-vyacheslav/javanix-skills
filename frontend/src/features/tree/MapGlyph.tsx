import type { NodeState } from './layout'

/**
 * Body of a node centred on 0,0 (also the legend swatch). Status is carried by shape and glyph, never by colour
 * alone: filled with a check, thick ring with a halo, hollow ring with a play triangle, thin grey ring with a
 * padlock, dashed grey ring with a cross.
 */
export function NodeGlyph({ state, color }: { state: NodeState; color: string }) {
  switch (state) {
    case 'done':
      return (
        <>
          <circle r={16} fill={color} />
          <path
            d="M-6,0 L-2,5 L6,-5"
            fill="none"
            stroke="var(--surface)"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )
    case 'active':
      return (
        <>
          <circle r={21} fill="none" stroke={color} strokeWidth={1.5} />
          <circle r={15} fill="var(--surface)" stroke={color} strokeWidth={4.5} />
        </>
      )
    case 'startable':
      return (
        <>
          <circle r={16} fill="var(--surface)" stroke={color} strokeWidth={2} />
          <path d="M-3,-5.5 L5,0 L-3,5.5Z" fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
        </>
      )
    case 'locked':
      return (
        <>
          <circle r={16} fill="var(--surface)" stroke="var(--muted)" strokeWidth={1.5} />
          <rect x={-5} y={-1} width={10} height={8} rx={1.5} fill="var(--muted)" />
          <path d="M-3,-1 V-3.5 a3,3 0 0 1 6,0 V-1" fill="none" stroke="var(--muted)" strokeWidth={1.8} />
        </>
      )
    case 'archived':
      return (
        <>
          <circle r={16} fill="var(--surface)" stroke="var(--muted)" strokeWidth={2.2} strokeDasharray="4 3" />
          <path d="M-5,-5 L5,5 M5,-5 L-5,5" stroke="var(--muted)" strokeWidth={2.2} strokeLinecap="round" />
        </>
      )
  }
}

/** The small "!" badge on the upper right of a node whose deadline has passed. */
export function OverdueBadge() {
  return (
    <g transform="translate(13 -13)">
      <circle r={7} fill="var(--danger)" stroke="var(--surface)" strokeWidth={1.5} />
      <path d="M0,-3.5 V0.5" stroke="var(--danger-fg)" strokeWidth={2} strokeLinecap="round" />
      <circle cy={3.4} r={1.1} fill="var(--danger-fg)" />
    </g>
  )
}
