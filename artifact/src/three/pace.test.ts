import { describe, expect, it } from 'vitest'
import { beat, Governor, refreshRate } from './pace'

const run = (hz: number, n = 60, jitter = 0) => Array.from({ length: n }, (_, i) => 1000 / hz + (i % 2 ? jitter : -jitter))

describe('frame pacing', () => {
  it('recognises the screen, even with jitter or some late frames', () => {
    for (const hz of [60, 120, 144, 165, 240]) expect(refreshRate(run(hz, 60, 0.25))).toBe(hz)
    expect(refreshRate([...run(60, 40), ...run(30, 20)])).toBe(60)
  })
  it('never drops an ordinary screen below 55 pictures a second', () => {
    for (const hz of [60, 75, 90, 100, 120, 144, 165, 240]) expect(hz / beat(hz)).toBeGreaterThanOrEqual(55)
    expect(beat(60)).toBe(1); expect(beat(120)).toBe(2); expect(beat(144)).toBe(2)
  })
})

describe('sharpness', () => {
  const play = (g: Governor, from: number, gap: number, frames: number, gpu: number | null = null) => {
    const said: string[] = []
    for (let i = 0; i < frames; i++) { const v = g.feed(from + i * gap, gap, 16.7, gpu, 1.3); if (v) said.push(v) }
    return said
  }
  it('softens at 40 fps, which the old rule ignored', () => { expect(play(new Governor(), 0, 25, 60)).toEqual(['softer']) })
  it('sharpens when there is room, but not when the GPU is nearly full', () => {
    expect(play(new Governor(), 10_000, 16.7, 200, 4)).toContain('sharper')
    expect(play(new Governor(), 10_000, 16.7, 400, 12)).toEqual([])
  })
  it('waits longer after a step up that did not hold', () => {
    const g = new Governor()
    expect(play(g, 0, 16.7, 140)).toEqual(['sharper'])
    expect(play(g, 2400, 25, 36)).toEqual(['softer'])
    expect(play(g, 3600, 16.7, 700)).toEqual([]) // 11.7 s of calm, still inside the longer wait
  })
  it('gives up only when nothing helps', () => { expect(play(new Governor(), 0, 90, 90).at(-1)).toBe('hopeless') })
  it('answers within seconds at 2 fps', () => { const said = play(new Governor(), 0, 500, 24); expect(said[0]).toBe('much softer'); expect(said).toContain('hopeless') })
})
