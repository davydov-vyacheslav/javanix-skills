import { AppShell, labelsByLocale, useSidebarCollapsed, type NavItem } from '@javanix-portal/widgets'
import { useMemo, type ReactNode } from 'react'
import { useSignOut } from '../identity/queries'
import { useLocale, useT } from '../../i18n'
import { navigate, useLocation } from '../../router'
import { branchNav, useBranchNav } from '../tree/branchNav'
import { BranchDot } from '../tree/BranchDot'
import { branchCounts } from '../tree/BranchList'
import { buildModel } from '../tree/model'
import { useTree } from '../tree/queries'
import { useToday } from '../tree/state'
import { BrandMark, GearIcon, TreeIcon } from './icons'
import { useAppsUrl } from './usePortal'
import { useShell } from './useShell'

const SKILL_ENTRY = [{ id: 'skills', name: 'Skill Tree', url: `${window.location.origin}/` }]

/**
 * The signed-in frame. From the shell gate (768 by 480) up it is the widgets shell: header, app switcher, profile menu
 * and a collapsible sidebar. Below it nothing but `main`, so the phone screens stay as they were.
 */
export function Shell({
  name,
  avatarUrl,
  timeZone,
  children,
}: {
  name: string
  avatarUrl?: string | null
  timeZone: string | undefined
  children: ReactNode
}) {
  const t = useT()
  const locale = useLocale()
  const { path } = useLocation()
  const shell = useShell()
  const [collapsed, setCollapsed] = useSidebarCollapsed({ storageKey: 'skills.sidebar' })
  const appsUrl = useAppsUrl(shell)
  const { signOut, failed } = useSignOut()
  // the sidebar is the branch menu; the tree comes from the cache the tree screen uses
  const tree = useTree(shell)
  const model = useMemo(() => (tree.data ? buildModel(tree.data) : undefined), [tree.data])
  const today = useToday(timeZone)
  const { currentId } = useBranchNav()
  const branches: NavItem[] =
    today && model?.branches
      ? model.branches.map((branch) => {
          const { active, overdue } = branchCounts(model, branch, today)
          return {
            id: branch.id,
            label: branch.title,
            href: `/?group=${branch.id}`,
            icon: <BranchDot color={branch.color} size={14} />,
            badge: active,
            badgeLabel: [
              active > 0 && t('tree.list.active', { count: String(active) }),
              overdue > 0 && t('tree.list.overdue', { count: String(overdue) }),
            ]
              .filter(Boolean)
              .join(', '),
          }
        })
      : []
  // the root is the topmost entry, flat like the branches: it takes the camera to the whole map
  const root: NavItem[] = model?.root
    ? [{ id: model.root.id, label: t('tree.root'), href: '/', icon: <TreeIcon /> }]
    : []
  const nav: NavItem[] = [
    ...root,
    ...branches,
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
      activeNavId={path === '/settings' ? 'settings' : (currentId ?? undefined)}
      onNavigate={(item, event) => {
        // modified and middle clicks keep the browser's own behaviour (a new tab)
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        if (item.id === 'settings') return navigate('/settings')
        // the root or a branch: the tree screen moves the camera and selects (it mounts first when we come from settings)
        branchNav.go(item.id)
        if (path !== '/') navigate('/')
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
