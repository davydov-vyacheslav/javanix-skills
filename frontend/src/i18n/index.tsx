import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { en, type Key } from './en'
import { ru } from './ru'
import { uk } from './uk'

export type Locale = 'en' | 'ru' | 'uk'

export const LOCALES: readonly Locale[] = ['en', 'ru', 'uk']

/** Each language named in its own language. */
export const LANGUAGE_NAMES: Record<Locale, string> = { en: 'English', ru: 'Русский', uk: 'Українська' }

const dictionaries = { en, ru, uk }

/** The first supported language of the device (en, ru, uk), else English. */
export function deviceLocale(): Locale {
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language]
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0]
    const found = LOCALES.find((l) => l === base)
    if (found) return found
  }
  return 'en'
}

export function translate(locale: Locale, key: Key, params?: Record<string, string>): string {
  const text: string = dictionaries[locale][key] ?? en[key]
  return params ? text.replace(/\{(\w+)\}/g, (_, name: string) => params[name] ?? '') : text
}

const LocaleContext = createContext<Locale>('en')

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
}

export function useLocale(): Locale {
  return useContext(LocaleContext)
}

export function useT(): (key: Key, params?: Record<string, string>) => string {
  const locale = useLocale()
  return useMemo(() => (key, params) => translate(locale, key, params), [locale])
}
