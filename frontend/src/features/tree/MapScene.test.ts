import { describe, expect, it } from 'vitest'
import { hitRadius } from './MapScene'

describe('hitRadius', () => {
  it('is 44 px across on screen at any zoom when the neighbours are far', () => {
    for (const k of [0.4, 1, 1.6]) expect(hitRadius(16, k, 1000) * k).toBeGreaterThanOrEqual(22 - 1e-9)
  })

  it('stops at half the distance to the nearest node, but never below the drawn body', () => {
    expect(hitRadius(16, 0.3, 84)).toBe(42)
    expect(hitRadius(16, 1, 20)).toBe(16)
  })
})
