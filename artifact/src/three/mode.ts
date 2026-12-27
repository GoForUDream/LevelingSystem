// Which picture to show. Three.js itself is only loaded once 3D is really wanted.
import { useSyncExternalStore } from 'react'
import type { Stage } from './stage'

export type Graphics = '3d' | '2d'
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

let choice = read(), failed = false
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((f) => f())
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }

export const setGraphics = (next: Graphics) => {
  choice = next
  failed = false
  try { localStorage.setItem(KEY, next) } catch { /* this device just asks again next time */ }
  tell()
}
/** 3D could not run here: carry on in 2D for this visit. */
export const giveUp = () => { failed = true; tell() }
export const useGraphics = () => useSyncExternalStore(subscribe, () => (able && !failed ? choice : '2d'))
export const canUse3D = able

/** The running scene, for the parts of the page that talk to it. */
let resting = false
export const live: { stage: Stage | null; readonly resting: boolean } = { stage: null, get resting() { return resting } }
export const setResting = (on: boolean) => { resting = on; live.stage?.setHero({ resting: on }) }
