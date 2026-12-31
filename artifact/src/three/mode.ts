// Which picture to show. Three.js itself is only loaded once 3D is really wanted.
import { useSyncExternalStore } from 'react'
import type { Stage } from './stage'

export type Graphics = '3d' | '2d'
export type Quality = 'high' | 'medium' | 'low'
const QKEY = 'graphics-quality'
const readQuality = (): Quality => { try { const q = localStorage.getItem(QKEY); return q === 'medium' || q === 'low' ? q : 'high' } catch { return 'high' } }
const KEY = 'graphics'
const read = (): Graphics => { try { return localStorage.getItem(KEY) === '2d' ? '2d' : '3d' } catch { return '3d' } }
const able = (() => {
  if (typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: !(import.meta.env.DEV && 'hold3d' in window) }) // no graphics card: not worth it
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch { return false }
})()

let choice = read(), quality = readQuality(), failed = false
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((f) => f())
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }

export const setGraphics = (next: Graphics) => {
  choice = next
  failed = false
  try { localStorage.setItem(KEY, next) } catch { /* this device just asks again next time */ }
  tell()
}
export const setQuality = (next: Quality) => {
  quality = next
  try { localStorage.setItem(QKEY, next) } catch { /* only for this visit then */ }
  live.stage?.setQuality(next)
  tell()
}
export const useQuality = () => useSyncExternalStore(subscribe, () => quality)
export const currentQuality = () => quality
/** 3D could not run here: carry on in 2D for this visit. */
export const giveUp = () => { failed = true; tell() }
export const useGraphics = () => useSyncExternalStore(subscribe, () => (able && !failed ? choice : '2d'))
export const canUse3D = able

/** The running scene, for the parts of the page that talk to it. */
let resting = false
export const live: { stage: Stage | null; readonly resting: boolean } = { stage: null, get resting() { return resting } }
export const setResting = (on: boolean) => { resting = on; live.stage?.setHero({ resting: on }) }
