import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react'
import { useT } from '../../i18n'
import { centreCam, EDGE, fitCam, revealCam, sheetCover, zoomed, type Cam } from './camera'
import { visibleLabels } from './declutter'
import { layoutRadial } from './layout'
import { neighbour } from './mapNav'
import { MapScene } from './MapScene'
import type { TreeModel } from './model'
import type { TreeItem } from './queries'

const ZOOM_STEP = 1.3
const DRAG = 6
const ORIGIN: Cam = { x: 0, y: 0, k: 1 }

const measured = (el: HTMLElement | null, prev: { w: number; h: number }) =>
  el && (el.clientWidth !== prev.w || el.clientHeight !== prev.h) ? { w: el.clientWidth, h: el.clientHeight } : prev

interface Props {
  model: TreeModel
  today: string
  filter: string | null
  selectedId: string | null
  /** A bottom sheet covers the lower part of the map while something is selected. */
  sheet: boolean
  /** Centre the first view on the selected item instead of fitting the map (a deep link, or a jump out of a filter). */
  centreFirst: boolean
  /** Called once the first view is placed, so a later remount (a new filter) fits again. */
  onPlaced: () => void
  /** The roving tab stop, kept by the parent so it survives the remount. */
  currentId: string | undefined
  onCurrent: (id: string) => void
  debug: boolean
  onSelect: (item: TreeItem | null) => void
}

/**
 * The map of one filter: the layout, the camera (pan, zoom, fit) and the keyboard. The parent keys it by the filter,
 * so a new filter lays out again and fits the view without any reset code here.
 */
export function MapCanvas({
  model,
  today,
  filter,
  selectedId,
  sheet,
  centreFirst,
  onPlaced,
  currentId,
  onCurrent,
  debug,
  onSelect,
}: Props) {
  const t = useT()
  const layout = useMemo(() => layoutRadial(model, filter), [model, filter])
  const area = useRef<HTMLDivElement | null>(null)
  const hint = useId()
  const pointers = useRef(new Map<number, { x: number; y: number; sx: number; sy: number; moved: boolean }>())
  const pinch = useRef<{ d: number; k: number } | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [cam, setCam] = useState<Cam>()
  // programmatic moves glide (CSS transition, switched off by reduced motion); dragging and wheel follow the pointer
  const [glide, setGlide] = useState(false)

  const ids = useMemo(
    () =>
      new Set([
        ...(layout.root ? [layout.root.item.id] : []),
        ...layout.branches.map((b) => b.item.id),
        ...layout.frames.map((f) => f.item.id),
        ...layout.nodes.map((n) => n.item.id),
      ]),
    [layout],
  )
  const where = useMemo(
    () =>
      new Map<string, { x: number; y: number }>([
        ...(layout.root ? [[layout.root.item.id, layout.root] as const] : []),
        ...layout.branches.map((b) => [b.item.id, b] as const),
        ...layout.frames.map((f) => [f.item.id, f.caption] as const),
        ...layout.nodes.map((n) => [n.item.id, n] as const),
      ]),
    [layout],
  )
  const tabStop =
    currentId && ids.has(currentId) ? currentId : (layout.branches[0]?.item.id ?? layout.root?.item.id ?? '')
  const forced = useMemo(() => new Set([selectedId ?? '', tabStop]), [selectedId, tabStop])
  const camera = cam ?? { x: 0, y: 0, k: 1 }
  const shown = useMemo(() => visibleLabels(layout, camera.k, forced), [layout, camera.k, forced])

  const bottom = sheet ? sheetCover(window.innerHeight) : EDGE
  const fit = () => fitCam(layout, size)
  const move = (next: Cam | ((c: Cam) => Cam), smooth: boolean) => {
    setGlide(smooth)
    setCam((c) => (typeof next === 'function' ? next(c ?? ORIGIN) : next))
  }
  const zoomCentre = (factor: number) => move((c) => zoomed(c, size.w / 2, size.h / 2, factor), true)

  // the first measurement places the view; a remount for a new filter always fits the whole map. A selection is
  // revealed once the map has its size for the open panel or sheet (the size is re-measured after the panel
  // opens), and again when the size changes while it stays selected; the placing render itself is left alone.
  const revealKey = `${selectedId}|${size.w}|${size.h}|${bottom}`
  const [revealed, setRevealed] = useState(revealKey)
  if (size.w > 0 && !cam) {
    const whole = fit()
    const p = centreFirst && selectedId ? where.get(selectedId) : undefined
    setCam(p ? centreCam(p, whole.k, size, bottom) : whole)
    setRevealed(revealKey)
  } else if (cam && revealKey !== revealed) {
    setRevealed(revealKey)
    const p = selectedId ? where.get(selectedId) : undefined
    if (p) move((c) => revealCam(c, p, size, bottom), true)
  }
  const placed = cam !== undefined
  useEffect(() => {
    if (placed) onPlaced()
  }, [placed, onPlaced])

  const focusItem = (item: TreeItem) => {
    onCurrent(item.id)
    area.current?.querySelector<SVGElement>(`[data-item-id="${item.id}"]`)?.focus({ preventScroll: true })
    const p = where.get(item.id)
    if (p) move((c) => revealCam(c, p, size, bottom), true)
  }

  const itemOf = (target: EventTarget) => {
    const el = (target as Element).closest('[data-item-id], [data-frame-id]')
    const id = el?.getAttribute('data-item-id') ?? el?.getAttribute('data-frame-id')
    return id ? model.itemById(id) : undefined
  }

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const item = itemOf(event.target)
    if (!item) return
    const { key } = event
    const modified = event.altKey || event.metaKey || event.ctrlKey
    if (key.startsWith('Arrow')) {
      if (modified) return
      event.preventDefault()
      const target = neighbour(model, key, item, ids)
      if (target) focusItem(target)
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      onSelect(item)
    } else if (key === 'Escape') {
      if (selectedId) onSelect(null)
    } else if (modified) return
    else if (key === '+' || key === '=') zoomCentre(ZOOM_STEP)
    else if (key === '-') zoomCentre(1 / ZOOM_STEP)
    else if (key === '0') move(fit(), true)
  }

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    const { clientX: x, clientY: y, pointerId } = event
    pointers.current.set(pointerId, { x, y, sx: x, sy: y, moved: false })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { d: Math.hypot(a!.x - b!.x, a!.y - b!.y), k: camera.k }
    }
  }
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const p = pointers.current.get(event.pointerId)
    if (!p) return
    const dx = event.clientX - p.x
    const dy = event.clientY - p.y
    if (!p.moved && Math.hypot(event.clientX - p.sx, event.clientY - p.sy) < DRAG) return
    if (!p.moved) {
      p.moved = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    p.x = event.clientX
    p.y = event.clientY
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y)
      const r = event.currentTarget.getBoundingClientRect()
      const g = pinch.current
      const mx = (a!.x + b!.x) / 2 - r.left
      const my = (a!.y + b!.y) / 2 - r.top
      move((c) => {
        const z = zoomed(c, mx, my, (g.k * d) / g.d / c.k)
        return { ...z, x: z.x + dx / 2, y: z.y + dy / 2 }
      }, false)
    } else move((c) => ({ ...c, x: c.x + dx, y: c.y + dy }), false)
  }
  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
  }
  // a click after a drag lands on the svg itself (the pointer is captured), so only a real tap reaches an item
  const onClick = (event: MouseEvent<SVGSVGElement>) => {
    const item = itemOf(event.target)
    if (item) onSelect(item)
  }

  // the wheel listener must be non-passive to keep the page from scrolling; the window size can change (rotation)
  useEffect(() => {
    const el = area.current
    if (!el) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const r = el.getBoundingClientRect()
      const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015))
      setGlide(false)
      setCam((c) => c && zoomed(c, event.clientX - r.left, event.clientY - r.top, factor))
    }
    const onResize = () => setSize((prev) => measured(el, prev))
    el.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('resize', onResize)
    return () => {
      el.removeEventListener('wheel', onWheel)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  // every layout is audited; the list is a developer aid (`?debug` also draws red rings)
  useEffect(() => console.info('layout collisions', layout.collisions), [layout])

  return (
    <div
      ref={(el) => {
        area.current = el
        setSize((prev) => measured(el, prev))
      }}
      className="absolute inset-0 overflow-hidden"
    >
      <svg
        role="group"
        aria-label={t('tree.map.label')}
        aria-describedby={hint}
        className="block size-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        onClick={onClick}
        onFocus={(event) => {
          const item = itemOf(event.target)
          if (item) onCurrent(item.id)
        }}
      >
        <g
          data-zoom={camera.k.toFixed(3)}
          style={{
            transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.k})`,
            transformOrigin: '0 0',
            transition: glide ? 'transform 220ms ease-out' : 'none',
          }}
        >
          <MapScene
            layout={layout}
            model={model}
            today={today}
            k={camera.k}
            selectedId={selectedId}
            currentId={tabStop}
            shown={shown}
            debug={debug}
          />
        </g>
      </svg>
      <p id={hint} className="sr-only">
        {t('tree.map.hint')}
      </p>
      <div className="absolute right-3 bottom-3 flex flex-col gap-2">
        <ZoomButton label={t('tree.zoomIn')} icon="M5 12h14M12 5v14" onClick={() => zoomCentre(ZOOM_STEP)} />
        <ZoomButton label={t('tree.zoomOut')} icon="M5 12h14" onClick={() => zoomCentre(1 / ZOOM_STEP)} />
        <ZoomButton
          label={t('tree.zoomFit')}
          icon="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
          onClick={() => move(fit(), true)}
        />
      </div>
    </div>
  )
}

function ZoomButton({ label, icon, onClick }: { label: string; icon: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="border-line bg-surface text-fg flex size-11 items-center justify-center rounded-xl border"
    >
      <svg
        aria-hidden="true"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={icon} />
      </svg>
    </button>
  )
}
