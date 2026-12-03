import { useT } from '../../i18n'
import { primaryClass } from '../../components/Section'

export function LoginPage({ failed }: { failed: boolean }) {
  const t = useT()
  return (
    <main className="safe-pad mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-semibold">{t('login.title')}</h1>
        <p className="text-muted mt-2">{t('login.subtitle')}</p>
      </div>
      {failed && (
        <p role="alert" className="text-danger">
          {t('login.error')}
        </p>
      )}
      <a href="/oauth2/authorization/idp" className={`${primaryClass} flex items-center justify-center`}>
        {t('login.button')}
      </a>
    </main>
  )
}
