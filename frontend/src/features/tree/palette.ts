import type { BranchColor } from './queries'

/** The CSS variable of each branch colour; the keys are the API enum, so a new colour fails to compile here. */
export const BRANCH_VAR: Record<BranchColor, string> = {
  red: 'var(--branch-red)',
  orange: 'var(--branch-orange)',
  amber: 'var(--branch-amber)',
  green: 'var(--branch-green)',
  teal: 'var(--branch-teal)',
  blue: 'var(--branch-blue)',
  purple: 'var(--branch-purple)',
  pink: 'var(--branch-pink)',
}

/** The palette ids in their documented order. */
export const BRANCH_COLORS = Object.keys(BRANCH_VAR) as BranchColor[]

/** The tree response types colours as plain strings (contract gap); this narrows them to the palette ids. */
export function isBranchColor(color: string | null): color is BranchColor {
  return color !== null && Object.hasOwn(BRANCH_VAR, color)
}

/** The CSS colour of an item's branch; neutral for the root or an unknown id. */
export const branchVar = (color: string | null) => (isBranchColor(color) ? BRANCH_VAR[color] : 'var(--muted)')
