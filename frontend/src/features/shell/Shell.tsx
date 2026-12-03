import { AppShell, labelsByLocale, useSidebarCollapsed, type NavItem } from '@davydov-vyacheslav/widgets'
import type { ReactNode } from 'react'
import { useSignOut } from '../identity/queries'
import { useLocale, useT } from '../../i18n'
import { navigate, useLocation } from '../../router'
import { BrandMark, GearIcon, TreeIcon } from './icons'
import { useAppsUrl } from './usePortal'
import { useShell } from './useShell'

const SKILL_ENTRY = [{ id: 'skills', name: 'Skill Tree', url: `${window.location.origin}/` }]

/**
 * The signed-in frame. From the shell gate (768 by 480) up it is the widgets shell: header, app switcher, profile menu
 * and a collapsible sidebar. Below it nothing but `main`, so the phone screens stay as they were.
 */
export function Shell({ name, avatarUrl, children }: { name: string; avatarUrl?: string | null; children: ReactNode }) {
  const t = useT()
  const locale = useLocale()
  const { path } = useLocation()
  const shell = useShell()
  const [collapsed, setCollapsed] = useSidebarCollapsed({ storageKey: 'skills.sidebar' })
  const appsUrl = useAppsUrl(shell)
  const { signOut, failed } = useSignOut()
  const nav: NavItem[] = [
    { id: 'tree', label: t('tree.title'), href: '/', icon: <TreeIcon /> },
    { id: 'settings', label: t('settings.title'), href: '/settings', icon: <GearIcon /> },
  ]
  return (
    <AppShell
      className={shell ? undefined : 'safe-pad'}
      appName="Skill Tree"
      logo={<BrandMark />}
      hideChrome={!shell}
      layout="wide"
      nav={nav}
      activeNavId={path === '/settings' ? 'settings' : 'tree'}
      onNavigate={(item, event) => {
        // modified and middle clicks keep the browser's own behaviour (a new tab)
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        navigate(item.href!)
      }}
      sidebarCollapsible
      sidebarCollapsed={collapsed}
      onSidebarCollapsedChange={setCollapsed}
      appsUrl={appsUrl}
      appsFallback={SKILL_ENTRY}
      currentAppId="skills"
      user={{ name, avatarUrl: avatarUrl ?? undefined }}
      onLogout={signOut}
      labels={labelsByLocale[locale]}
    >
      {failed && (
        <p role="alert" className="text-danger px-4 py-2">
          {t('account.signOutFailed')}
        </p>
      )}
      {children}
    </AppShell>
  )
}
