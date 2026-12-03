import { describe, expect, it } from 'vitest'
import { en } from './en'
import { ru } from './ru'
import { uk } from './uk'
import { compareText, formatDateTime, formatDay } from './format'
import { deviceLocale, translate } from './index'
import { setDevice } from '../test/mockApi'

describe('dictionaries', () => {
  it('have the same keys in every language', () => {
    expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort())
    expect(Object.keys(uk).sort()).toEqual(Object.keys(en).sort())
  })

  it('translate with parameters and fall back to English for a missing entry', () => {
    expect(translate('ru', 'prefs.useDevice', { zone: 'Asia/Tokyo' })).toContain('Asia/Tokyo')
    const original = ru['common.cancel']
    // @ts-expect-error simulate a missing entry at runtime
    delete ru['common.cancel']
    expect(translate('ru', 'common.cancel')).toBe('Cancel')
    ru['common.cancel'] = original
  })
})

describe('deviceLocale', () => {
  it('picks the first supported language', () => {
    setDevice(['de-DE', 'uk-UA', 'ru'], 'UTC')
    expect(deviceLocale()).toBe('uk')
  })

  it('falls back to English', () => {
    setDevice(['de-DE'], 'UTC')
    expect(deviceLocale()).toBe('en')
  })
})

describe('Intl helpers', () => {
  it('format a date in the effective locale and zone', () => {
    const date = '2026-11-22T23:30:00Z'
    expect(formatDateTime(date, 'en', 'UTC')).toContain('2026')
    expect(formatDateTime(date, 'ru', 'Asia/Tokyo')).not.toBe(formatDateTime(date, 'en', 'Asia/Tokyo'))
  })

  it('shows the year of a calendar date only outside the current year', () => {
    expect(formatDay('2026-06-05', 'en', '2026-11-22')).toBe('Jun 5')
    expect(formatDay('2025-12-31', 'en', '2026-01-01')).toBe('Dec 31, 2025')
  })

  it('sort titles with the locale collator', () => {
    expect(['ё', 'е', 'ж'].sort((a, b) => compareText(a, b, 'ru'))).toEqual(['е', 'ё', 'ж'])
  })
})
