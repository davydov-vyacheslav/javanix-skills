import { describe, expect, it } from 'vitest'
import { ApiError, errorKey } from './problems'
import { translate } from '../i18n'

describe('error codes of the hardening', () => {
  it.each(['limit_reached', 'payload_too_large'] as const)('%s maps to its own translation key', (code) => {
    const error = new ApiError({ code, status: code === 'limit_reached' ? 422 : 413 })
    expect(error.key).toBe(code)
    expect(errorKey(error)).toBe(`errors.${code}`)
  })

  it('an unknown code is still unknown', () => {
    expect(errorKey(new ApiError({ code: 'something_new' }))).toBe('errors.unknown')
  })

  it.each(['en', 'ru', 'uk'] as const)('%s has a text of its own for both codes', (locale) => {
    expect(translate(locale, 'errors.limit_reached')).not.toBe(translate(locale, 'errors.unknown'))
    expect(translate(locale, 'errors.payload_too_large')).not.toBe(translate(locale, 'errors.unknown'))
  })
})
