import { useQueryClient } from '@tanstack/react-query'
import { api } from '../../api/client'
import { Avatar } from '../../components/Avatar'
import { Row, Section, buttonClass } from '../../components/Section'
import { useT } from '../../i18n'
import { ME_KEY } from '../identity/queries'
import { SETTINGS_KEY } from './queries'

export function AccountSection({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) {
  const t = useT()
  const qc = useQueryClient()

  async function signOut() {
    try {
      await api.POST('/api/v1/auth/logout')
    } finally {
      // whatever the answer, the client returns to the signed-out state
      qc.removeQueries({ queryKey: SETTINGS_KEY })
      qc.setQueryData(ME_KEY, null)
    }
  }

  return (
    <Section title={t('account.title')}>
      <Row>
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={name} url={avatarUrl} />
          <span className="truncate font-medium">{name}</span>
        </span>
        <button type="button" className={buttonClass} onClick={() => void signOut()}>
          {t('account.signOut')}
        </button>
      </Row>
    </Section>
  )
}
