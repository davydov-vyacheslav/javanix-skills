import { describe, expect, it } from 'vitest'
import { layoutRadial } from './layout'
import { demoTree, treeBuilder } from './layoutFixtures'
import { buildModel } from './model'
import { centreCam, EDGE, fitCam, revealCam, sheetCover, TOP, zoomed, ZOOM_MAX, ZOOM_MIN } from './camera'

const size = { w: 1000, h: 600 }
const screenOf = (c: { x: number; y: number; k: number }, p: { x: number; y: number }) => ({
  x: c.x + p.x * c.k,
  y: c.y + p.y * c.k,
})

describe('camera', () => {
  it('fits the whole map inside the free area, long names included, and centres it', () => {
    const phone = { w: 390, h: 844 }
    const B = treeBuilder()
    const sport = B.branch('Спорт и здоровье тела', 'green')
    const group = B.group(sport, 'Боевые искусства Японии')
    B.seg(group, ['Начальный уровень', 'Средний уровень', 'Высокий уровень', 'Мастерский уровень'], null, 'dda')
    const soft = B.branch('Мʼякі навички спілкув', 'blue')
    B.seg(B.group(soft, 'Іноземні мови світу'), ['Базовий рівень мови', 'Просунутий рівень'], null, 'da')
    B.node(soft, 'Публічні виступи перед')
    const layout = layoutRadial(buildModel(B.tree()), null)
    const c = fitCam(layout, phone)
    const sx = (x: number) => c.x + x * c.k
    const sy = (y: number) => c.y + y * c.k
    const xs: number[] = [sx(0) - 36, sx(0) + 36]
    const ys: number[] = [sy(0) - 36, sy(0) + 36]
    for (const f of layout.frames) {
      xs.push(
        sx(f.rect.x),
        sx(f.rect.x + f.rect.width),
        sx(f.caption.x) - f.caption.width / 2,
        sx(f.caption.x) + f.caption.width / 2,
      )
      ys.push(sy(f.rect.y), sy(f.rect.y + f.rect.height))
    }
    for (const b of layout.branches) xs.push(sx(b.x) - b.width / 2, sx(b.x) + b.width / 2)
    for (const n of layout.nodes) {
      const half = (Math.max(...n.lines.map((l) => l.length)) * 6.4) / 2
      xs.push(sx(n.x) - half, sx(n.x) + half)
      ys.push(sy(n.y) - 16, sy(n.y) + 16)
    }
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(EDGE - 0.001)
    expect(Math.max(...xs)).toBeLessThanOrEqual(phone.w - EDGE + 0.001)
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(TOP - 0.001)
    expect(Math.max(...ys)).toBeLessThanOrEqual(phone.h - EDGE + 0.001)
    // centred: the margins left and right are equal to within the label overhang of the outermost nodes
    const left = Math.min(...xs) - EDGE
    const right = phone.w - EDGE - Math.max(...xs)
    expect(Math.abs(left - right)).toBeLessThan(40)
  })

  it('never zooms a tiny map past the fit limit, nor a huge one below the minimum', () => {
    const tiny = layoutRadial(buildModel(treeBuilder().tree()), null)
    expect(fitCam(tiny, size).k).toBe(1.6)
    const demo = layoutRadial(buildModel(demoTree()), null)
    expect(fitCam(demo, { w: 20, h: 80 }).k).toBe(ZOOM_MIN)
  })

  it('zooms around a point and stays within the limits', () => {
    const c = zoomed({ x: 0, y: 0, k: 1 }, 100, 100, 2)
    expect(screenOf(c, { x: 100, y: 100 })).toEqual({ x: 100, y: 100 })
    expect(zoomed(c, 0, 0, 1e6).k).toBe(ZOOM_MAX)
    expect(zoomed(c, 0, 0, 1e-6).k).toBe(ZOOM_MIN)
  })

  it('centres a point in the part the sheet leaves free, zoomed to at least 0.8', () => {
    const bottom = 300
    const c = centreCam({ x: 40, y: 20 }, 0.3, size, bottom)
    expect(c.k).toBe(0.8)
    const s = screenOf(c, { x: 40, y: 20 })
    expect(s.x).toBeCloseTo(size.w / 2)
    expect(s.y).toBeCloseTo(TOP + (size.h - TOP - bottom) / 2)
    expect(centreCam({ x: 0, y: 0 }, 1.2, size, bottom).k).toBe(1.2)
  })

  it('reveals the least: nothing when visible, a pan when under the covered edges', () => {
    const c = { x: 0, y: 0, k: 1 }
    expect(revealCam(c, { x: 500, y: 300 }, size, 8)).toBe(c)
    // too far right: pulled back inside the margin
    expect(screenOf(revealCam(c, { x: 990, y: 300 }, size, 8), { x: 990, y: 300 }).x).toBe(size.w - 50)
    // behind the sheet that covers the lower part
    const covered = revealCam(c, { x: 500, y: 500 }, size, 300)
    expect(screenOf(covered, { x: 500, y: 500 }).y).toBe(size.h - 300 - 50)
  })

  it('reveals with the width of the map left beside a side panel', () => {
    const c = { x: 0, y: 0, k: 1 }
    const narrow = { w: size.w - 340, h: size.h }
    expect(revealCam(c, { x: 900, y: 300 }, size, 8)).toBe(c)
    expect(screenOf(revealCam(c, { x: 900, y: 300 }, narrow, 8), { x: 900, y: 300 }).x).toBe(narrow.w - 50)
  })

  it('lets the sheet reach 85% of the viewport and still keeps the point below the chips', () => {
    expect(sheetCover(800)).toBe(680)
    const c = revealCam({ x: 0, y: 0, k: 1 }, { x: 500, y: 500 }, { w: 400, h: 700 }, sheetCover(800))
    expect(screenOf(c, { x: 500, y: 500 }).y).toBe(TOP + 50)
  })
})
