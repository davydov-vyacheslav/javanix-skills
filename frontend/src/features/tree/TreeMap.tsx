import { useId, useState } from 'react'
import { useT } from '../../i18n'
import { Crumbs } from './Crumbs'
import { Icon } from './Icon'
import { MapCanvas } from './MapCanvas'
import { MapLegend } from './MapLegend'
import type { TreeModel } from './model'
import type { EdgeEnd } from './connect'
import type { Edge, TreeItem } from './queries'

interface Props {
  model: TreeModel
  today: string
  selectedId: string | null
  selectedEdge: string | null
  /** Shown as selected without being selected (a phone while a context menu is open). */
  emphasis: { id: string | null; edge: string | null }
  sheet: boolean
  goto: { id: string } | null
  onMenu: (item: TreeItem, x: number, y: number) => void
  onSelect: (item: TreeItem | null) => void
  onSelectEdge: (edge: Edge | null) => void
  onEdgeMenu: (edge: Edge, x: number, y: number) => void
  onConnect: (fromId: string, toId: string) => Promise<void>
  onMoveEdge: (edge: Edge, end: EdgeEnd, targetId: string) => Promise<void>
  onAdd: (fromId: string) => void
  /** The item and its ancestors the camera was last sent to or that is selected; empty shows no bar. */
  path: TreeItem[]
  /** Phone: the bar is short. */
  compact: boolean
  onGo: (item: TreeItem) => void
  /** The branch list toggle; absent where the shell's sidebar is the branch menu. */
  list?: { open: boolean; onToggle: () => void }
}

/** The radial map with its overlays: the branch list toggle (without the shell) and breadcrumbs on top, legend and help bottom left. */
export function TreeMap({
  model,
  today,
  selectedId,
  selectedEdge,
  emphasis,
  sheet,
  goto,
  onMenu,
  onSelect,
  onSelectEdge,
  onEdgeMenu,
  onConnect,
  onMoveEdge,
  onAdd,
  path,
  compact,
  onGo,
  list,
}: Props) {
  const t = useT()
  const [debug] = useState(() => new URLSearchParams(window.location.search).has('debug'))
  const [help, setHelp] = useState(false)
  // the roving tab stop follows the selection
  const [currentId, setCurrentId] = useState<string>()
  const [seen, setSeen] = useState(selectedId)
  if (selectedId !== seen) {
    setSeen(selectedId)
    if (selectedId) setCurrentId(selectedId)
  }
  const helpId = useId()

  return (
    <div className="relative min-h-0 flex-1">
      <MapCanvas
        model={model}
        today={today}
        selectedId={selectedId}
        selectedEdge={selectedEdge}
        emphasis={emphasis}
        sheet={sheet}
        goto={goto}
        onMenu={onMenu}
        currentId={currentId}
        onCurrent={setCurrentId}
        debug={debug}
        onSelect={onSelect}
        onSelectEdge={onSelectEdge}
        onEdgeMenu={onEdgeMenu}
        onConnect={onConnect}
        onMoveEdge={onMoveEdge}
        onAdd={onAdd}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-2 px-3 py-2">
        {list && (
          <button
            type="button"
            aria-label={t('tree.list.title')}
            title={t('tree.list.title')}
            aria-expanded={list.open}
            onClick={list.onToggle}
            className="border-line bg-surface text-fg pointer-events-auto flex size-11 shrink-0 items-center justify-center rounded-xl border"
          >
            <Icon name="list" />
          </button>
        )}
        {path.length > 0 && <Crumbs path={path} compact={compact} onGo={onGo} />}
      </div>
      <div className="absolute bottom-3 left-3 flex max-h-[calc(100%-9rem)] flex-col items-start gap-2">
        {help && <MapLegend id={helpId} />}
        <button
          type="button"
          aria-expanded={help}
          aria-controls={help ? helpId : undefined}
          onClick={() => setHelp(!help)}
          className="border-line bg-surface text-fg min-h-11 shrink-0 rounded-xl border px-4 font-medium"
        >
          {t('tree.legend.toggle')}
        </button>
      </div>
    </div>
  )
}
