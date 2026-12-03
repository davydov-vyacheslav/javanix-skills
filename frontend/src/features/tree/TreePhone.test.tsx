import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { idOf, openTree } from '../../test/openTree'

afterEach(() => Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true }))

// jsdom has no layout: the 44px rule is checked on the classes that give a target its size, and the real
// measurements (WebKit, 360 and 390px, light and dark, en and ru) were taken in a browser
const SIZED = /(^|\s)(min-h|h|size)-(11|12|14|16)(\s|$)/
// a label is a target when it carries a radio or a checkbox; around a text field the field itself is measured
const TARGETS =
  'button, a[href], summary, select, input:not([type=radio]):not([type=checkbox]), label:has(input[type=radio], input[type=checkbox])'

function unsized(): string[] {
  return [...document.body.querySelectorAll<HTMLElement>(TARGETS)]
    .filter((el) => !el.closest('.sr-only') && !SIZED.test(el.className))
    .map((el) => `${el.tagName} "${el.textContent?.slice(0, 30)}" ${el.className}`)
}

describe.each([360, 390])('phone at %ipx', (px) => {
  it('gives every control of the sheets and the dialogs a 44px target', async () => {
    await openTree({}, `/?node=${idOf('10 km')}`, px)
    await screen.findByRole('dialog', { name: '10 km' })
    expect(unsized()).toEqual([])

    fireEvent.click(screen.getByRole('button', { name: 'Delete…' }))
    await screen.findByRole('dialog', { name: 'Delete 10 km?' })
    expect(unsized()).toEqual([])
  })

  it('gives the map controls, the chips, the legend and the branch dialogs a 44px target', async () => {
    await openTree({}, '/', px)
    fireEvent.click(screen.getByRole('button', { name: 'Legend and help' }))
    expect(unsized()).toEqual([])
    fireEvent.click(screen.getByRole('button', { name: 'Root' }))
    await screen.findByRole('dialog', { name: 'Root' })
    fireEvent.click(screen.getByRole('button', { name: 'Add branch' }))
    await screen.findByRole('dialog', { name: 'Add branch' })
    expect(unsized()).toEqual([])
  })

  it('gives the colour dialog a 44px target', async () => {
    await openTree({}, `/?group=${idOf('Sport')}`, px)
    const sheet = await screen.findByRole('dialog', { name: 'Sport' })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Change colour' }))
    await screen.findByRole('dialog', { name: 'Colour of Sport' })
    expect(unsized()).toEqual([])
  })
})
