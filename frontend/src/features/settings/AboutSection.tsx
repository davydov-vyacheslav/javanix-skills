import { Row, Section } from '../../components/Section'
import { useT } from '../../i18n'
import { useServerInfo } from './queries'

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
      {mismatch && <p className="px-4 py-2 text-sm">{t('about.mismatch')}</p>}
    </Section>
  )
}
