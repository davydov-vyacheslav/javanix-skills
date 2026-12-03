import { Row, Section } from '../../components/Section'
import { useT } from '../../i18n'
import { useServerInfo } from './queries'

const SOURCE_URL = 'https://github.com/davydov-vyacheslav/javanix-skills'
const LICENCE = 'AGPL-3.0-or-later'

export const APP_VERSION = import.meta.env.VITE_APP_VERSION || 'dev'

export function AboutSection() {
  const t = useT()
  const info = useServerInfo()
  const server = info.data
  const mismatch = server !== undefined && APP_VERSION !== 'dev' && server.version !== APP_VERSION
  return (
    <Section title={t('about.title')}>
      <Row>
        <span>{t('about.app')}</span>
        <span className="text-muted" data-testid="app-version">
          {APP_VERSION}
        </span>
      </Row>
      <Row>
        <span>{t('about.server')}</span>
        <span className="text-muted" data-testid="server-version">
          {server
            ? server.commit === 'unknown'
              ? server.version
              : `${server.version} (${server.commit})`
            : info.isError
              ? t('about.unavailable')
              : t('common.loading')}
        </span>
      </Row>
      <Row>
        <a
          href={SOURCE_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('about.sourceLabel')}
          className="text-accent flex min-h-11 flex-1 items-center justify-between gap-3 font-medium"
        >
          {t('about.source')}
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
        </a>
      </Row>
      <Row>
        <span>{t('about.licence')}</span>
        <span className="text-muted">{LICENCE}</span>
      </Row>
      {mismatch && <p className="px-4 py-2 text-sm">{t('about.mismatch')}</p>}
    </Section>
  )
}
