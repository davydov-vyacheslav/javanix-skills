import { useId, useState } from 'react'
import { useT } from '../../i18n'
import { MapCanvas } from './MapCanvas'
import { MapLegend } from './MapLegend'
import type { TreeModel } from './model'
import { BranchDot } from './BranchDot'
import type { TreeItem } from './queries'

interface Props {
  model: TreeModel
  today: string
  filter: string | null
  onFilter: (branch: TreeItem | null) => void
  selectedId: string | null
  sheet: boolean
  centreFirst: boolean
  onPlaced: () => void
  onSelect: (item: TreeItem | null) => void
}

const chipClass = 'pointer-events-auto flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4'

/** The radial map with its overlays: branch filter chips on top, legend and help bottom left. */
export function TreeMap({ model, today, filter, onFilter, selectedId, sheet, centreFirst, onPlaced, onSelect }: Props) {
  const t = useT()
  const [debug] = useState(() => new URLSearchParams(window.location.search).has('debug'))
  const [help, setHelp] = useState(false)
  // the roving tab stop outlives the map's remount for a new filter (the map falls back when the item is gone)
  const [currentId, setCurrentId] = useState<string>()
  const [seen, setSeen] = useState(selectedId)
  if (selectedId !== seen) {
    setSeen(selectedId)
    if (selectedId) setCurrentId(selectedId)
  }
  const helpId = useId()

  const chip = (id: string, pressed: boolean, label: string, onClick: () => void, color?: string | null) => (
    <button
      type="button"
      key={id}
      aria-pressed={pressed}
      onClick={onClick}
      className={`${chipClass} ${pressed ? 'bg-accent text-accent-fg border-accent font-semibold' : 'border-line bg-surface text-fg'}`}
    >
      {pressed && (
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 8.5l3.5 3.5L13 4.5" />
        </svg>
      )}
      {color !== undefined && <BranchDot color={color} size={12} />}
      {label}
    </button>
  )

  return (
    <div className="relative min-h-0 flex-1">
      <MapCanvas
        key={filter ?? 'all'}
        model={model}
        today={today}
        filter={filter}
        selectedId={selectedId}
        sheet={sheet}
        centreFirst={centreFirst}
        onPlaced={onPlaced}
        currentId={currentId}
        onCurrent={setCurrentId}
        debug={debug}
        onSelect={onSelect}
      />
      <div
        role="group"
        aria-label={t('tree.chips')}
        className="pointer-events-none absolute inset-x-0 top-0 flex gap-2 overflow-x-auto px-3 py-2 [scrollbar-width:none]"
      >
        {chip('all', filter === null, t('tree.chip.all'), () => onFilter(null))}
        {model.branches.map((b) =>
          chip(b.id, filter === b.id, b.title, () => onFilter(filter === b.id ? null : b), b.color),
        )}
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
