import { memo, useId, useMemo } from 'react'
import { edgeHitWidth, handlePoints } from './connect'
import { useT } from '../../i18n'
import type { Seg } from './geometry'
import { HOP_RADIUS } from './geometry'
import type { DependencyLine, NodeLayout, RadialLayout } from './layout'
import { NodeGlyph, OverdueBadge } from './MapGlyph'
import { edgeKey, type TreeModel } from './model'
import { isOverdue, mapLabel } from './nodeText'
import { BRANCH_COLORS, BRANCH_VAR } from './palette'
import type { BranchColor, TreeItem } from './queries'

interface Props {
  layout: RadialLayout
  model: TreeModel
  today: string
  /** Zoom: pills, labels and hit areas keep their size on screen, so they are scaled by 1/k. */
  k: number
  selectedId: string | null
  /** The selected arrow, as `edgeKey`: highlighted, with a handle at each end. */
  selectedEdge: string | null
  /** A touch hold on this task has armed a link: its ring pulses until the finger moves or lifts. */
  armedId: string | null
  /** The one tab stop of the map. */
  currentId: string
  /** Ids whose label or pill fits at this zoom (see `visibleLabels`). */
  shown: ReadonlySet<string>
  /** `?debug`: red rings on the nodes the layout could not keep clear. */
  debug: boolean
  /** A link is being dragged from `fromId`: `valid` tasks are marked, the others dimmed; `overId` is under the pointer. */
  connect: { fromId: string; valid: ReadonlySet<string>; overId: string | null } | null
}

const ARROW_NEUTRAL = 'fg'
/** Half of the smallest touch target (44 px), on screen. */
const TOUCH = 22

/**
 * Radius, in world units, of a node's transparent hit circle: 44 screen px across at any zoom, but never into the
 * neighbour (half the distance to the nearest other node), and never smaller than the drawn body `r`.
 */
export function hitRadius(r: number, k: number, nearest: number): number {
  return Math.max(r, Math.min(TOUCH / k, nearest / 2))
}

/** Straight path with a semicircle over each crossing. */
function hopPath(seg: Seg, hops: DependencyLine['hops']): string {
  const [x1, y1, x2, y2] = seg
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const at = (x: number, y: number, d: number) => `${(x + ux * d).toFixed(1)},${(y + uy * d).toFixed(1)}`
  let d = `M${x1.toFixed(1)},${y1.toFixed(1)}`
  for (const h of hops)
    d += ` L${at(h.x, h.y, -HOP_RADIUS)} A${HOP_RADIUS},${HOP_RADIUS} 0 0 1 ${at(h.x, h.y, HOP_RADIUS)}`
  return `${d} L${x2.toFixed(1)},${y2.toFixed(1)}`
}

const RING = 'pointer-events-none fill-none opacity-0 group-focus-visible:opacity-100 stroke-accent'

/**
 * The map's drawing: frames, connectors, nodes, then name pills on top. It does not depend on the camera position, so
 * panning does not redraw it; clicks and keys are handled once on the svg (`data-item-id`, `data-frame-id`).
 */
export const MapScene = memo(function MapScene({
  layout,
  model,
  today,
  k,
  selectedId,
  selectedEdge,
  armedId,
  currentId,
  shown,
  debug,
  connect,
}: Props) {
  const t = useT()
  const uid = useId()
  const colorOfBranch = new Map(layout.branches.map((b) => [b.item.id, b.color]))
  const branchOf = new Map<string, string>([
    ...layout.branches.map((b): [string, string] => [b.item.id, b.item.id]),
    ...layout.frames.map((f): [string, string] => [f.item.id, f.branchId]),
    ...layout.nodes.map((n): [string, string] => [n.item.id, n.branchId]),
  ])
  const colorName = (id: string): BranchColor | undefined => colorOfBranch.get(branchOf.get(id) ?? '')
  const paint = (id: string) => {
    const name = colorName(id)
    return name ? BRANCH_VAR[name] : 'var(--fg)'
  }
  const titleOf = (id: string) => model.itemById(id)?.title ?? ''
  const marker = (name: string) => `url(#${uid}-${name})`
  const involved = new Set(layout.collisions.involved)
  const nearest = useMemo(
    () =>
      new Map(
        layout.nodes.map((n) => [
          n.item.id,
          Math.min(...layout.nodes.filter((o) => o !== n).map((o) => Math.hypot(o.x - n.x, o.y - n.y))),
        ]),
      ),
    [layout],
  )

  const itemProps = (item: TreeItem, state: NodeLayout['state'] | undefined) => ({
    role: 'button' as const,
    tabIndex: item.id === currentId ? 0 : -1,
    'aria-label': mapLabel(t, model, item, state, today),
    'aria-current': selectedId === item.id ? ('true' as const) : undefined,
    'data-item-id': item.id,
    className: 'group cursor-pointer outline-none',
  })
  /** Any task but an archived one starts a link by being dragged. */
  const linkable = (item: TreeItem) => item.kind === 'node' && item.status !== 'archived'

  /** A one-line name pill (branch or group caption) at its anchor; drawn only when it fits, but always a button. */
  const pill = (item: TreeItem, x: number, y: number, width: number) => {
    const w = width
    const base = itemProps(item, undefined)
    if (!shown.has(item.id))
      return <g key={item.id} {...base} transform={`translate(${x} ${y})`} pointerEvents="none" />
    return (
      <g key={item.id} {...base} transform={`translate(${x} ${y})`}>
        <g transform={`scale(${1 / k})`}>
          <rect
            x={-w / 2 - 4}
            y={-13}
            width={w + 8}
            height={26}
            rx={13}
            strokeWidth={2.5}
            className={`fill-none ${selectedId === item.id ? 'stroke-fg' : 'stroke-transparent'}`}
          />
          <rect x={-w / 2 - 4} y={-13} width={w + 8} height={26} rx={13} strokeWidth={3.5} className={RING} />
          <rect
            x={-w / 2}
            y={-9}
            width={w}
            height={18}
            rx={9}
            strokeWidth={1.5}
            className="fill-surface"
            stroke={paint(item.id)}
          />
          <text y={4} textAnchor="middle" fontSize={11} fontWeight={600} className="fill-fg pointer-events-none">
            {item.title}
          </text>
          <rect
            x={-Math.max(w + 8, 2 * TOUCH) / 2}
            y={-TOUCH}
            width={Math.max(w + 8, 2 * TOUCH)}
            height={2 * TOUCH}
            fill="transparent"
          />
        </g>
      </g>
    )
  }

  const node = (n: NodeLayout) => {
    const { item, state } = n
    const R = state === 'active' ? 21 : 16
    const dim = state === 'locked' || state === 'archived'
    const hit = hitRadius(R, k, nearest.get(item.id) ?? Infinity)
    const target = connect?.valid.has(item.id) === true
    const inactive = connect && !target && connect.fromId !== item.id
    const base = itemProps(item, state)
    return (
      <g
        key={item.id}
        {...base}
        className={linkable(item) ? base.className.replace('cursor-pointer', 'cursor-grab') : base.className}
        transform={`translate(${n.x} ${n.y})`}
        opacity={inactive ? 0.35 : undefined}
      >
        <title>{linkable(item) ? `${item.title}\n${t('tree.link.hint')}` : item.title}</title>
        {debug && involved.has(item.id) && (
          <circle r={27} fill="none" stroke="var(--danger)" strokeWidth={3} data-debug="collision" />
        )}
        <circle
          r={R + 8}
          strokeWidth={2.5}
          className={`fill-none ${selectedId === item.id ? 'stroke-fg' : 'stroke-transparent'}`}
        />
        <circle r={R + 8} strokeWidth={3.5} className={RING} />
        <NodeGlyph state={state} color={paint(item.id)} />
        {isOverdue(item, today) && <OverdueBadge />}
        {(target || connect?.fromId === item.id) && (
          <circle
            r={R + 8}
            fill="none"
            className="stroke-accent pointer-events-none"
            strokeWidth={connect?.overId === item.id ? 4.5 : 2.5}
            strokeDasharray={target ? undefined : '4 3'}
          />
        )}
        <circle r={hit} fill="transparent" />
        {armedId === item.id && (
          <circle
            r={R + 8}
            fill="none"
            className="stroke-accent pointer-events-none motion-safe:animate-pulse"
            strokeWidth={4.5}
            data-armed="true"
          />
        )}
        {shown.has(item.id) && (
          <text
            y={R + (3 + 11 * 0.85) / k}
            textAnchor="middle"
            fontSize={11 / k}
            fontWeight={dim ? 500 : 600}
            strokeWidth={3 / k}
            strokeLinejoin="round"
            style={{ paintOrder: 'stroke' }}
            className={`stroke-bg pointer-events-none ${dim ? 'fill-muted' : 'fill-fg'}`}
          >
            {n.lines.map((line, i) => (
              <tspan key={i} x={0} dy={i === 0 ? 0 : (11 * 1.15) / k}>
                {line}
              </tspan>
            ))}
          </text>
        )}
      </g>
    )
  }

  const rootItem = layout.root?.item
  const selectedLine = selectedEdge ? layout.dependencies.find((d) => edgeKey(d) === selectedEdge) : undefined
  const handles = selectedLine && handlePoints(selectedLine.seg, k)

  return (
    <>
      <defs>
        {[...BRANCH_COLORS, ARROW_NEUTRAL].map((name) => (
          <marker
            key={name}
            id={`${uid}-${name}`}
            viewBox="0 0 10 10"
            refX={8}
            refY={5}
            markerWidth={11}
            markerHeight={11}
            markerUnits="userSpaceOnUse"
            orient="auto"
          >
            <path d="M0,1 L9,5 L0,9 Z" fill={name === ARROW_NEUTRAL ? 'var(--fg)' : BRANCH_VAR[name as BranchColor]} />
          </marker>
        ))}
      </defs>

      <g aria-hidden="true">
        {layout.frames.map((f) => {
          const color = paint(f.item.id)
          const selected = selectedId === f.item.id
          return (
            <rect
              key={f.item.id}
              data-frame-id={f.item.id}
              x={f.rect.x}
              y={f.rect.y}
              width={f.rect.width}
              height={f.rect.height}
              rx={8}
              fill={`color-mix(in srgb, ${color} ${3 + 2.5 * Math.min(f.depth + 1, 6)}%, var(--bg))`}
              stroke={selected ? 'var(--fg)' : `color-mix(in srgb, ${color} 55%, var(--bg))`}
              strokeWidth={selected ? 2.5 : 1}
              strokeDasharray={selected ? undefined : '3 3'}
              vectorEffect="non-scaling-stroke"
              className="cursor-pointer"
            />
          )
        })}
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          {layout.structure.map((s) => (
            <path
              key={`${s.fromId}-${s.toId}`}
              d={`M${s.seg[0]},${s.seg[1]} L${s.seg[2]},${s.seg[3]}`}
              stroke={paint(s.toId)}
              strokeWidth={1.6}
              opacity={0.7}
            />
          ))}
        </g>
      </g>

      {/* the arrows are buttons (named "From A to B") but not tab stops: the dependency rows of the panels are the keyboard way */}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {layout.dependencies.map((d) => {
          const key = edgeKey(d)
          const selected = selectedEdge === key
          const line = `M${d.seg[0]},${d.seg[1]} L${d.seg[2]},${d.seg[3]}`
          return (
            <g
              key={key}
              role="button"
              tabIndex={-1}
              aria-label={t('tree.edge.name', { from: titleOf(d.predecessorId), to: titleOf(d.successorId) })}
              aria-current={selected ? 'true' : undefined}
              data-edge={key}
              className="group cursor-pointer outline-none"
            >
              {selected && <path d={line} stroke="var(--fg)" strokeWidth={9} opacity={0.25} data-edge-halo="true" />}
              <path
                d={line}
                strokeWidth={9}
                className="stroke-accent pointer-events-none opacity-0 group-focus-visible:opacity-100"
              />
              {d.cross ? (
                <path
                  d={hopPath(d.seg, d.hops)}
                  stroke="var(--fg)"
                  strokeWidth={2.25}
                  strokeDasharray="10 6"
                  strokeLinecap="butt"
                  markerEnd={marker(ARROW_NEUTRAL)}
                />
              ) : (
                <path
                  d={line}
                  stroke={paint(d.predecessorId)}
                  strokeWidth={3}
                  strokeDasharray={d.dotted ? '0.1 6' : undefined}
                  markerEnd={marker(colorName(d.predecessorId) ?? ARROW_NEUTRAL)}
                />
              )}
              <path d={line} stroke="transparent" strokeWidth={edgeHitWidth(k)} pointerEvents="stroke" />
            </g>
          )
        })}
      </g>

      {rootItem && layout.root && (
        <g {...itemProps(rootItem, undefined)} transform={`translate(${layout.root.x} ${layout.root.y})`}>
          <circle
            r={36}
            strokeWidth={2.5}
            className={`fill-none ${selectedId === rootItem.id ? 'stroke-fg' : 'stroke-transparent'}`}
          />
          <circle r={36} strokeWidth={3.5} className={RING} />
          <circle r={28} strokeWidth={2.5} className="fill-surface stroke-fg" />
          <text y={4} textAnchor="middle" fontSize={12} fontWeight={700} className="fill-fg pointer-events-none">
            {t('tree.root')}
          </text>
        </g>
      )}
      {layout.nodes.map(node)}
      {layout.branches.map((b) => pill(b.item, b.x, b.y, b.width))}
      {layout.frames.map((f) => pill(f.item, f.caption.x, f.caption.y, f.caption.width))}
      {handles && !connect && (
        <g>
          {(['start', 'end'] as const).map((end) => (
            <g
              key={end}
              data-handle={end}
              data-handle-edge={selectedEdge}
              transform={`translate(${handles[end].x} ${handles[end].y}) scale(${1 / k})`}
              className="cursor-grab"
            >
              <title>{t(end === 'start' ? 'tree.edge.handle.start' : 'tree.edge.handle.end')}</title>
              <circle r={7} className="fill-accent stroke-surface" strokeWidth={2} />
              <circle r={14} fill="transparent" />
            </g>
          ))}
        </g>
      )}
    </>
  )
})
