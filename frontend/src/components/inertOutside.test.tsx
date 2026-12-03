import { render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Dialog } from './Dialog'
import { inertOutside } from './inertOutside'

afterEach(() => {
  document.body.replaceChildren()
})

function add(tag: string, attrs: Record<string, string> = {}) {
  const el = document.createElement(tag)
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v))
  document.body.append(el)
  return el
}

describe('inertOutside', () => {
  it('keeps the shell inert until the Dialog closes when the Sheet underneath is released first', () => {
    const shell = add('div')
    const status = add('div', { role: 'status' })
    const sheet = add('div')
    const releaseSheet = inertOutside(sheet)
    expect(shell.hasAttribute('inert')).toBe(true)
    expect(status.hasAttribute('inert')).toBe(false)

    const view = render(<Dialog title="Edit" onClose={() => undefined}>{null}</Dialog>)
    expect(sheet.hasAttribute('inert')).toBe(true)
    expect(status.hasAttribute('inert')).toBe(false)

    sheet.remove()
    releaseSheet()
    expect(shell.hasAttribute('inert')).toBe(true)

    view.unmount()
    expect(shell.hasAttribute('inert')).toBe(false)
    expect(status.hasAttribute('inert')).toBe(false)
  })

  it('leaves what was already inert alone', () => {
    const other = add('div', { inert: '' })
    inertOutside(add('div'))()
    expect(other.hasAttribute('inert')).toBe(true)
  })
})
