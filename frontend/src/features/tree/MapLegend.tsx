import type { ReactNode } from 'react'
import { useT } from '../../i18n'
import type { NodeState } from './layout'
import { NodeGlyph, OverdueBadge } from './MapGlyph'

const STATES: { state: NodeState; label: 'done' | 'active' | 'startable' | 'locked' | 'archived' }[] = [
  { state: 'done', label: 'done' },
  { state: 'active', label: 'active' },
  { state: 'startable', label: 'startable' },
  { state: 'locked', label: 'locked' },
  { state: 'archived', label: 'archived' },
]

const GREEN = 'var(--branch-green)'

function Row({ children, text }: { children: ReactNode; text: string }) {
  return (
    <li className="flex min-h-8 items-center gap-3">
      <span className="flex w-[30px] shrink-0 justify-center" aria-hidden="true">
        {children}
      </span>
      <span>{text}</span>
    </li>
  )
}

const Line = ({ children }: { children: ReactNode }) => (
  <svg width="30" height="14" viewBox="0 0 30 14" fill="none" strokeLinecap="round">
    {children}
  </svg>
)

/** What the shapes and lines of the map mean, drawn with the map's own glyphs. */
export function MapLegend({ id }: { id: string }) {
  const t = useT()
  return (
    <section
      id={id}
      aria-label={t('tree.legend.toggle')}
      className="bg-surface border-line w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto overscroll-contain rounded-xl border p-3 text-sm"
    >
      <ul>
        <Row text={t('tree.legend.root')}>
          <svg width="30" height="30" viewBox="-17 -17 34 34">
            <circle r={15} className="fill-surface stroke-fg" strokeWidth={2.5} />
          </svg>
        </Row>
        {STATES.map(({ state, label }) => (
          <Row key={state} text={t(`tree.legend.${label}`)}>
            <svg width="30" height="30" viewBox="-30 -30 60 60">
              <NodeGlyph state={state} color={GREEN} />
            </svg>
          </Row>
        ))}
        <Row text={t('tree.legend.overdue')}>
          <svg width="30" height="30" viewBox="1 -25 24 24">
            <OverdueBadge />
          </svg>
        </Row>
        <Row text={t('tree.legend.frame')}>
          <svg width="30" height="22" viewBox="0 0 30 22">
            <rect
              x="1"
              y="3"
              width="28"
              height="17"
              rx="3"
              strokeDasharray="3 3"
              fill={`color-mix(in srgb, ${GREEN} 8%, var(--bg))`}
              stroke={`color-mix(in srgb, ${GREEN} 55%, var(--bg))`}
            />
            <rect x="4" y="0" width="14" height="7" rx="3.5" className="fill-surface" stroke={GREEN} />
          </svg>
        </Row>
        <Row text={t('tree.legend.branch')}>
          <svg width="30" height="16" viewBox="0 0 30 16">
            <rect x="1" y="3" width="28" height="10" rx="5" className="fill-surface" stroke={GREEN} strokeWidth="1.5" />
          </svg>
        </Row>
        <Row text={t('tree.legend.structure')}>
          <Line>
            <path d="M1,7 H29" stroke={GREEN} strokeWidth="1.6" opacity="0.7" />
          </Line>
        </Row>
        <Row text={t('tree.legend.dependency')}>
          <Line>
            <path d="M1,7 H26" stroke={GREEN} strokeWidth="3" />
            <path d="M22,3 L29,7 L22,11Z" fill={GREEN} stroke="none" />
          </Line>
        </Row>
        <Row text={t('tree.legend.pending')}>
          <Line>
            <path d="M1,7 H26" stroke={GREEN} strokeWidth="3" strokeDasharray="0.1 6" />
            <path d="M22,3 L29,7 L22,11Z" fill={GREEN} stroke="none" />
          </Line>
        </Row>
        <Row text={t('tree.legend.cross')}>
          <Line>
            <path d="M1,7 H26" stroke="var(--fg)" strokeWidth="2.25" strokeDasharray="10 6" strokeLinecap="butt" />
            <path d="M22,3 L29,7 L22,11Z" fill="var(--fg)" stroke="none" />
          </Line>
        </Row>
      </ul>
      <p className="text-muted mt-2">{t('tree.legend.help')}</p>
    </section>
  )
}
