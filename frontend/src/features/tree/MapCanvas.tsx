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
import { errorKey } from '../../api/problems'
import { useT } from '../../i18n'
import { centreCam, EDGE, fitCam, revealCam, sheetCover, zoomed, type Cam } from './camera'
import { canConnect, canRewire, dropTarget, type EdgeEnd } from './connect'
import { visibleLabels } from './declutter'
import { Icon } from './Icon'
import { layoutRadial } from './layout'
import { neighbour } from './mapNav'
import { MapScene } from './MapScene'
import type { Point } from './geometry'
import { edgeOf, type TreeModel } from './model'
import type { Edge, TreeItem } from './queries'

const ZOOM_STEP = 1.3
const DRAG = 6
/** A finger held this long on a task arms a link drag; held to `LINK_MENU_MS` without moving it opens the menu. */
const LINK_HOLD_MS = 400
const LINK_MENU_MS = 700
const LONG_PRESS_MS = 500
const ORIGIN: Cam = { x: 0, y: 0, k: 1 }

const measured = (el: HTMLElement | null, prev: { w: number; h: number }) =>
  el && (el.clientWidth !== prev.w || el.clientHeight !== prev.h) ? { w: el.clientWidth, h: el.clientHeight } : prev

interface Props {
  model: TreeModel
  today: string
  selectedId: string | null
  /** The selected arrow, `predecessor,successor`. */
  selectedEdge: string | null
  /** An item or arrow shown as selected only while its menu is open (a phone, where selecting opens the sheet). */
  emphasis: { id: string | null; edge: string | null }
  /** A bottom sheet covers the lower part of the map while something is selected. */
  sheet: boolean
  /** A request to move the camera to an item; a new object is a new request, also for the same item. */
  goto: { id: string } | null
  /** Open the context menu of an item at a viewport point (right click, long press, Menu key). */
  onMenu: (item: TreeItem, x: number, y: number) => void
  /** The roving tab stop, kept by the parent so it survives the remount. */
  currentId: string | undefined
  onCurrent: (id: string) => void
  debug: boolean
  onSelect: (item: TreeItem | null) => void
  /** Select an arrow, or clear the selection. */
  onSelectEdge: (edge: Edge | null) => void
  /** Open the context menu of an arrow at a viewport point. */
  onEdgeMenu: (edge: Edge, x: number, y: number) => void
  /** Create the edge a drag from a task ended on; rejects with the server's error. */
  onConnect: (fromId: string, toId: string) => Promise<void>
  /** Move one end of an arrow to another task (add the new edge, remove the old one); rejects with the server's error. */
  onMoveEdge: (edge: Edge, end: EdgeEnd, targetId: string) => Promise<void>
  /** A link dragged from a task was dropped on empty space: open the form for a new task after it. */
  onAdd: (fromId: string) => void
}

/** The map: the layout, the camera (pan, zoom, fit, move to an item) and the keyboard and pointer input. */
export function MapCanvas({
  model,
  today,
  selectedId,
  selectedEdge,
  emphasis,
  sheet,
  goto,
  onMenu,
  currentId,
  onCurrent,
  debug,
  onSelect,
  onSelectEdge,
  onEdgeMenu,
  onConnect,
  onMoveEdge,
  onAdd,
}: Props) {
  const t = useT()
  const layout = useMemo(() => layoutRadial(model), [model])
  const area = useRef<HTMLDivElement | null>(null)
  const hint = useId()
  const pointers = useRef(new Map<number, { x: number; y: number; sx: number; sy: number; moved: boolean }>())
  const pinch = useRef<{ d: number; k: number } | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [cam, setCam] = useState<Cam>()
  // a drag from a task, or of one end of the selected arrow (`move`): `fromId` is the fixed end, the live arrow's other
  // end follows the pointer; `valid` are the marked targets
  const link = useRef<{
    pointerId: number
    fromId: string
    sx: number
    sy: number
    valid: Set<string>
    live: boolean
    move?: { edge: Edge; end: EdgeEnd }
  }>(null)
  const [connect, setConnect] = useState<{
    fromId: string
    valid: ReadonlySet<string>
    overId: string | null
    /** Moving the start of an arrow: it is drawn from the pointer to `fromId`. */
    reverse: boolean
  } | null>(null)
  // a touch hold has armed a link on this task
  const [armed, setArmed] = useState<string | null>(null)
  const [pointer, setPointer] = useState({ x: 0, y: 0 })
  const [notice, setNotice] = useState<string | null>(null)
  const arrow = useId()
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
  const forced = useMemo(
    () => new Set([selectedId ?? '', emphasis.id ?? '', tabStop]),
    [selectedId, emphasis.id, tabStop],
  )
  const camera = cam ?? { x: 0, y: 0, k: 1 }
  const shown = useMemo(() => visibleLabels(layout, camera.k, forced), [layout, camera.k, forced])

  const bottom = sheet ? sheetCover(window.innerHeight) : EDGE
  const fit = () => fitCam(layout, size)
  const move = (next: Cam | ((c: Cam) => Cam), smooth: boolean) => {
    setGlide(smooth)
    setCam((c) => (typeof next === 'function' ? next(c ?? ORIGIN) : next))
  }
  const zoomCentre = (factor: number) => move((c) => zoomed(c, size.w / 2, size.h / 2, factor), true)

  // the first measurement places the view: the whole map, or centred on the item a deep link opened. A selection is
  // revealed once the map has its size for the open panel or sheet (the size is re-measured after the panel
  // opens), and again when the size changes while it stays selected; the placing render itself is left alone.
  const revealKey = `${selectedId}|${size.w}|${size.h}|${bottom}`
  const [revealed, setRevealed] = useState(revealKey)
  if (size.w > 0 && !cam) {
    const whole = fit()
    const p = selectedId ? where.get(selectedId) : undefined
    setCam(p ? centreCam(p, whole.k, size, bottom) : whole)
    setRevealed(revealKey)
  } else if (cam && revealKey !== revealed) {
    setRevealed(revealKey)
    const p = selectedId ? where.get(selectedId) : undefined
    if (p) move((c) => revealCam(c, p, size, bottom), true)
  }

  // moving to an item: the root shows the whole map, a branch or group fits its content, a task is centred (a phone
  // sheet covers the map, so there a group is centred too). The size is read from the DOM: opening the panel in the
  // same update has just narrowed the map.
  useEffect(() => {
    const el = area.current
    const item = goto && model.itemById(goto.id)
    const p = goto && where.get(goto.id)
    if (!el || !item || !p) return
    const box = { w: el.clientWidth, h: el.clientHeight }
    const under = item.kind === 'group' && item.parentId !== null && !sheet
    move((c) => {
      if (item.parentId === null) return fitCam(layout, box)
      if (under) return fitCam(layout, box, new Set([item.id, ...model.descendants(item).map((d) => d.id)]))
      return centreCam(p, c.k, box, bottom)
    }, true)
    // only a new request moves the camera, not a new layout or size
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goto])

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

  // an arrow, or a handle of the selected arrow: the handles sit on top and cover much of a short arrow, so a click on
  // one is still a click on that arrow (its menu and selection)
  const edgeOfTarget = (target: EventTarget) => {
    const el = target as Element
    const key =
      el.closest('[data-edge]')?.getAttribute('data-edge') ??
      el.closest('[data-handle]')?.getAttribute('data-handle-edge')
    return key ? edgeOf(model, key)?.edge : undefined
  }

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const item = itemOf(event.target)
    const edge = item ? undefined : edgeOfTarget(event.target)
    if (!item && !edge) return
    const { key } = event
    const modified = event.altKey || event.metaKey || event.ctrlKey
    if (key === 'ContextMenu' || (key === 'F10' && event.shiftKey)) {
      event.preventDefault()
      const r = (event.target as Element).getBoundingClientRect()
      if (item) onMenu(item, r.left + r.width / 2, r.bottom)
      else onEdgeMenu(edge!, r.left + r.width / 2, r.bottom)
    } else if (!item) {
      if (key === 'Enter' || key === ' ') {
        event.preventDefault()
        onSelectEdge(edge!)
      } else if (key === 'Escape' && selectedEdge) onSelect(null)
    } else if (key.startsWith('Arrow')) {
      if (modified) return
      event.preventDefault()
      const target = neighbour(model, key, item, ids)
      if (target) focusItem(target)
    } else if (key === 'Enter' || key === ' ') {
      event.preventDefault()
      onSelect(item)
    } else if (key === 'Escape') {
      if (selectedId || selectedEdge) onSelect(null)
    } else if (modified) return
    else if (key === '+' || key === '=') zoomCentre(ZOOM_STEP)
    else if (key === '-') zoomCentre(1 / ZOOM_STEP)
    else if (key === '0') move(fit(), true)
  }

  // A finger held on an item opens its menu (the click that follows the release must not select). On a task it first
  // arms a link drag (`LINK_HOLD_MS`, the ring pulses) and opens the menu only after `LINK_MENU_MS`; a mouse drags at once.
  const pressTimer = useRef<number>(undefined)
  const armTimer = useRef<number>(undefined)
  const pressed = useRef(false)
  const stopTimers = () => {
    window.clearTimeout(pressTimer.current)
    window.clearTimeout(armTimer.current)
  }
  useEffect(() => stopTimers, [])
  const worldOf = (event: PointerEvent<SVGSVGElement>) => {
    const r = event.currentTarget.getBoundingClientRect()
    return { x: (event.clientX - r.left - camera.x) / camera.k, y: (event.clientY - r.top - camera.y) / camera.k }
  }
  const cancelLink = () => {
    link.current = null
    setConnect(null)
    setArmed(null)
  }
  const linkable = (item: TreeItem | undefined): item is TreeItem => item?.kind === 'node' && item.status !== 'archived'
  const startLink = (pointerId: number, x: number, y: number, fromId: string, move?: { edge: Edge; end: EdgeEnd }) => {
    const valid = new Set(
      layout.nodes
        .map((n) => n.item.id)
        .filter((id) => (move ? canRewire(model, move.edge, move.end, id) : canConnect(model, fromId, id))),
    )
    link.current = { pointerId, fromId, sx: x, sy: y, valid, live: false, move }
  }
  // a drag from a task or a handle is not a pan: the pointer is the link's alone until it is released
  const dragLink = (event: PointerEvent<SVGSVGElement>, l: NonNullable<typeof link.current>) => {
    if (!l.live) {
      if (Math.hypot(event.clientX - l.sx, event.clientY - l.sy) < DRAG) return
      l.live = true
      stopTimers()
      setArmed(null)
      event.currentTarget.setPointerCapture(event.pointerId)
    }
    const p = worldOf(event)
    setPointer(p)
    const overId = dropTarget(layout.nodes, p, camera.k)?.item.id ?? null
    const reverse = l.move?.end === 'start'
    setConnect((c) => (c && c.overId === overId ? c : { fromId: l.fromId, valid: l.valid, overId, reverse }))
  }
  const dropLink = (event: PointerEvent<SVGSVGElement>, l: NonNullable<typeof link.current>) => {
    cancelLink()
    if (!l.live) return // a click: the click event that follows selects
    const over = dropTarget(layout.nodes, worldOf(event), camera.k)?.item.id
    const { move } = l
    if (move) {
      const current = move.end === 'end' ? move.edge.successorId : move.edge.predecessorId
      if (over === undefined || over === current) return
      if (!l.valid.has(over)) setNotice(t('tree.connect.invalid'))
      else onMoveEdge(move.edge, move.end, over).catch((e: unknown) => setNotice(t(errorKey(e))))
      return
    }
    if (over === undefined) onAdd(l.fromId)
    else if (over === l.fromId) return
    else if (!l.valid.has(over)) setNotice(t('tree.connect.invalid'))
    else onConnect(l.fromId, over).catch((e: unknown) => setNotice(t(errorKey(e))))
  }

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    const { clientX: x, clientY: y, pointerId } = event
    setNotice(null)
    if (link.current) return
    stopTimers()
    pressed.current = false
    const handle = (event.target as Element).closest('[data-handle]')
    const moved = handle && edgeOf(model, handle.getAttribute('data-handle-edge') ?? '')
    // only the primary button drags an end: a right click (or ctrl-click on a Mac) on a handle is the arrow's menu
    if (handle && moved && event.button === 0 && !event.ctrlKey) {
      const end = handle.getAttribute('data-handle') as EdgeEnd
      startLink(pointerId, x, y, end === 'end' ? moved.edge.predecessorId : moved.edge.successorId, {
        edge: moved.edge,
        end,
      })
      return
    }
    const item = itemOf(event.target)
    const touch = event.pointerType === 'touch'
    if (linkable(item) && !touch && event.button === 0 && !event.ctrlKey) {
      startLink(pointerId, x, y, item.id)
      return
    }
    pointers.current.set(pointerId, { x, y, sx: x, sy: y, moved: false })
    const edge = item ? undefined : edgeOfTarget(event.target)
    if (touch && pointers.current.size === 1 && (item || edge)) {
      const open = () => {
        if (link.current?.live) return
        cancelLink()
        pressed.current = true
        if (item) onMenu(item, x, y)
        else onEdgeMenu(edge!, x, y)
      }
      if (linkable(item)) {
        pressTimer.current = window.setTimeout(open, LINK_MENU_MS)
        armTimer.current = window.setTimeout(() => {
          const p = pointers.current.get(pointerId)
          if (!p || p.moved) return
          pointers.current.delete(pointerId)
          startLink(pointerId, x, y, item.id)
          pressed.current = true
          setArmed(item.id)
        }, LINK_HOLD_MS)
      } else pressTimer.current = window.setTimeout(open, LONG_PRESS_MS)
    }
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { d: Math.hypot(a!.x - b!.x, a!.y - b!.y), k: camera.k }
    }
  }
  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const l = link.current
    if (l) {
      if (l.pointerId === event.pointerId) dragLink(event, l)
      return
    }
    const p = pointers.current.get(event.pointerId)
    if (!p) return
    const dx = event.clientX - p.x
    const dy = event.clientY - p.y
    if (!p.moved && Math.hypot(event.clientX - p.sx, event.clientY - p.sy) < DRAG) return
    stopTimers()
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
    const l = link.current
    if (l) {
      if (l.pointerId === event.pointerId) dropLink(event, l)
      return
    }
    stopTimers()
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinch.current = null
  }
  // a click after a drag lands on the svg itself (the pointer is captured), so only a real tap reaches an item
  const onClick = (event: MouseEvent<SVGSVGElement>) => {
    if (pressed.current) {
      pressed.current = false
      return
    }
    const item = itemOf(event.target)
    if (item) return onSelect(item)
    const edge = edgeOfTarget(event.target)
    if (edge) onSelectEdge(edge)
  }
  const onContextMenu = (event: MouseEvent<SVGSVGElement>) => {
    // a touch hold that armed a link: the menu comes from our own timer, after the window to drag
    if (link.current) return event.preventDefault()
    const item = itemOf(event.target)
    const edge = item ? undefined : edgeOfTarget(event.target)
    if (!item && !edge) return
    event.preventDefault()
    if (item) onMenu(item, event.clientX, event.clientY)
    else onEdgeMenu(edge!, event.clientX, event.clientY)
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

  // Escape cancels a link drag; it must not also close the detail, so it is taken before the svg sees it
  const linking = connect !== null
  useEffect(() => {
    if (!linking) return
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      cancelLink()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [linking])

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
        onPointerCancel={(event) => (link.current ? cancelLink() : onPointerUp(event))}
        onKeyDown={onKeyDown}
        onClick={onClick}
        onContextMenu={onContextMenu}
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
            selectedId={emphasis.id ?? selectedId}
            selectedEdge={emphasis.edge ?? selectedEdge}
            armedId={armed}
            currentId={tabStop}
            shown={shown}
            debug={debug}
            connect={connect}
          />
          {connect && (
            <LiveArrow
              id={arrow}
              k={camera.k}
              from={where.get(connect.fromId)}
              to={
                (connect.overId !== null && connect.valid.has(connect.overId) && where.get(connect.overId)) || pointer
              }
              reverse={connect.reverse}
            />
          )}
        </g>
      </svg>
      <p id={hint} className="sr-only">
        {t('tree.map.hint')}
      </p>
      {notice && (
        <div
          role="alert"
          className="border-line bg-surface text-danger absolute inset-x-3 top-16 flex items-center gap-2 rounded-xl border py-1 pr-1 pl-3"
        >
          <span className="min-w-0 flex-1">{notice}</span>
          <button
            type="button"
            aria-label={t('tree.connect.dismiss')}
            title={t('tree.connect.dismiss')}
            onClick={() => setNotice(null)}
            className="text-fg flex size-11 shrink-0 items-center justify-center"
          >
            <Icon name="close" />
          </button>
        </div>
      )}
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

/** The arrow of a link being dragged, from the source task to the pointer or to the valid task under it (or the reverse). */
function LiveArrow({
  id,
  k,
  from,
  to,
  reverse,
}: {
  id: string
  k: number
  from: Point | undefined
  to: Point
  /** Drawn from `to` to `from` (the start of an arrow is being moved). */
  reverse: boolean
}) {
  if (!from) return null
  const [a, b] = reverse ? [to, from] : [from, to]
  return (
    <g pointerEvents="none" aria-hidden="true">
      <defs>
        <marker id={id} viewBox="0 0 10 10" refX={8} refY={5} markerWidth={4} markerHeight={4} orient="auto">
          <path d="M0,1 L9,5 L0,9 Z" fill="var(--accent)" />
        </marker>
      </defs>
      <line
        x1={a.x}
        y1={a.y}
        x2={b.x}
        y2={b.y}
        stroke="var(--accent)"
        strokeWidth={3 / k}
        strokeDasharray={`${8 / k} ${5 / k}`}
        strokeLinecap="round"
        markerEnd={`url(#${id})`}
      />
    </g>
  )
}
