export const en = {
  'common.loading': 'Loading…',
  'common.cancel': 'Cancel',
  'common.retry': 'Try again',

  'login.title': 'Skill Tree',
  'login.subtitle': 'Grow your skills and track what comes next.',
  'login.button': 'Sign in with GitHub',
  'login.error': 'Sign-in did not work. Please try again.',

  'errors.validation': 'The value is not valid.',
  'errors.unauthorized': 'Your session has ended. Please sign in again.',
  'errors.csrf': 'The request was rejected. Reload the page and try again.',
  'errors.not_found': 'Not found.',
  'errors.unknown': 'Something went wrong. Please try again.',
  'errors.network': 'No connection to the server. Please try again.',

  'settings.title': 'Settings',

  'account.title': 'Account',
  'account.signOut': 'Sign out',

  'prefs.title': 'Language and timezone',
  'prefs.language': 'Language',
  'prefs.timezone': 'Timezone',
  'prefs.useDevice': "Use this device's timezone ({zone})",

  'about.title': 'About',
  'about.app': 'App',
  'about.server': 'Server',
  'about.mismatch': 'The app and the server have different versions. Reload the page.',
  'about.unavailable': 'Unavailable',

  'data.title': 'Account data',
  'data.export': 'Export my data',
  'data.delete': 'Delete account',
  'data.deleteTitle': 'Delete account?',
  'data.deleteBody': 'This permanently deletes your account and all your data. It cannot be undone.',
  'data.deleteConfirm': 'Delete',
} as const

export type Key = keyof typeof en
export type Dict = Record<Key, string>
