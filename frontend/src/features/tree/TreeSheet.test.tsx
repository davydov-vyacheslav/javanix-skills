import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { idOf, openTree } from '../../test/openTree'

afterEach(() => {
  Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true })
  document.querySelectorAll('[data-chrome]').forEach((el) => el.remove())
})

/** Stands in for the portal shell (header, sidebar), which lives beside the app root in `body`. */
function addChrome() {
  const chrome = document.createElement('nav')
  chrome.setAttribute('data-chrome', '')
  chrome.innerHTML = '<button>Sidebar</button>'
  document.body.prepend(chrome)
  return chrome
}

describe.each([390, 800])('modal sheet at %ipx', (px) => {
  it('keeps focus and assistive technology away from the shell and the map while open', async () => {
    const chrome = addChrome()
    await openTree({}, `/?node=${idOf('10 km')}`, px)
    const sheet = await screen.findByRole('dialog', { name: '10 km' })

    expect(sheet.closest('[inert]')).toBeNull()
    expect(sheet.parentElement?.parentElement).toBe(document.body)
    expect(chrome.hasAttribute('inert')).toBe(true)
    expect(screen.getByRole('heading', { name: 'Skill Tree' }).closest('[inert]')).not.toBeNull()
    expect(document.querySelector('[data-item-id]')?.closest('[inert]')).not.toBeNull()
    // outcomes are still announced
    expect(screen.getByRole('status').closest('[inert]')).toBeNull()

    fireEvent.keyDown(sheet, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(chrome.hasAttribute('inert')).toBe(false)
    expect(document.querySelector('[inert]')).toBeNull()
  })

  it('closes with the scrim and returns focus to the item', async () => {
    await openTree({}, `/?node=${idOf('10 km')}`, px)
    await screen.findByRole('dialog', { name: '10 km' })

    fireEvent.click(document.querySelector('.fixed.inset-0.z-10')!)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(document.querySelector(`[data-item-id="${idOf('10 km')}"]`))
  })
})
