import { branchVar } from './palette'

/** A small colour marker; decoration only (the branch title always sits next to it). */
export function BranchDot({ color, size = 12 }: { color: string | null; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 rounded-full"
      style={{ width: size, height: size, background: branchVar(color) }}
    />
  )
}
