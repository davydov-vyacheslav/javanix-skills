import { errorKey } from '../../api/problems'
import { Link } from '../../components/Link'
import { useT } from '../../i18n'
import { AboutSection } from './AboutSection'
import { AccountSection } from './AccountSection'
import { DataSection } from './DataSection'
import { PrefsSection } from './PrefsSection'
import type { UserSettings } from './queries'

interface Props {
  name: string
  avatarUrl?: string | null
  settings: UserSettings | undefined
  settingsError: unknown
}

export function SettingsPage({ name, avatarUrl, settings, settingsError }: Props) {
  const t = useT()
  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <Link to="/" className="text-accent mb-2 flex min-h-11 items-center font-medium">
        {t('settings.back')}
      </Link>
      <h1 className="mb-4 text-2xl font-semibold">{t('settings.title')}</h1>
      <AccountSection name={name} avatarUrl={avatarUrl} />
      {settings ? (
        <PrefsSection settings={settings} />
      ) : settingsError ? (
        <p role="alert" className="text-danger mb-6">
          {t(errorKey(settingsError))}
        </p>
      ) : null}
      <AboutSection />
      <DataSection />
    </div>
  )
}
