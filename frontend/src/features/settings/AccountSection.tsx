import { Avatar } from '@davydov-vyacheslav/widgets'
import { Row, Section, buttonClass } from '../../components/Section'
import { useT } from '../../i18n'
import { useSignOut } from '../identity/queries'

export function AccountSection({ name, avatarUrl }: { name: string; avatarUrl?: string | null }) {
  const t = useT()
  const { signOut, failed } = useSignOut()

  return (
    <Section title={t('account.title')}>
      <Row>
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={name} url={avatarUrl} letters={2} size={40} />
          <span className="truncate font-medium">{name}</span>
        </span>
        <button type="button" className={buttonClass} onClick={signOut}>
          {t('account.signOut')}
        </button>
      </Row>
      {failed && (
        <p role="alert" className="text-danger px-4 py-2">
          {t('account.signOutFailed')}
        </p>
      )}
    </Section>
  )
}
