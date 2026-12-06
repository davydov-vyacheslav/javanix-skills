import { Fragment } from 'react'
import { useT } from '../../i18n'
import { Icon } from './Icon'
import type { TreeModel } from './model'
import type { TreeItem } from './queries'

/** The item and its ancestors, the root first. */
export function pathTo(model: TreeModel, item: TreeItem): TreeItem[] {
  const path: TreeItem[] = []
  for (let at: TreeItem | undefined = item; at; at = at.parentId ? model.itemById(at.parentId) : undefined)
    path.unshift(at)
  return path
}

interface Props {
  path: TreeItem[]
  /** Phone: only the parent and the item itself, so the bar stays one short line. */
  compact: boolean
  onGo: (item: TreeItem) => void
}

/** Root > branch > group > item over the map. Every crumb but the last moves the camera to that item. */
export function Crumbs({ path, compact, onGo }: Props) {
  const t = useT()
  const shown = compact ? path.slice(-2) : path
  return (
    <nav aria-label={t('tree.crumbs')} className="pointer-events-auto min-w-0">
      <ol className="border-line bg-surface flex items-center overflow-x-auto rounded-xl border px-1 [scrollbar-width:none]">
        {shown.map((item, i) => {
          const name = item.parentId === null ? t('tree.root') : item.title
          const last = i === shown.length - 1
          return (
            <Fragment key={item.id}>
              {i > 0 && (
                <li aria-hidden="true" className="text-muted">
                  <Icon name="next" />
                </li>
              )}
              <li className="shrink-0">
                {last ? (
                  <span aria-current="location" className="flex min-h-11 items-center px-2 font-semibold">
                    {name}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onGo(item)}
                    className="text-accent hover:bg-surface-2 active:bg-surface-2 flex min-h-11 items-center rounded-lg px-2"
                  >
                    {name}
                  </button>
                )}
              </li>
            </Fragment>
          )
        })}
      </ol>
    </nav>
  )
}
