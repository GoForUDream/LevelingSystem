// Persistence. In the artifact, data lives in the artifact's own database under the viewer's
// private path; on localhost (dev, tests) it lives in localStorage.
//
// Layout, one collection per person:
//   w<week>[-n]  { tasks: { <id>: task } }   tasks grouped by the week they are due
//   goals        { goals: { <id>: goal } }
//   profile      { badges: { <badge id>: unlocked at }, language }
// Writes merge only the fields that changed, so two open devices don't overwrite each other.
import type { StoredGoal, StoredTask } from './engine'

export type Json = Record<string, unknown>
export type Docs = Map<string, Json>

interface Snap { id: string; data(): Json | undefined }
interface QuerySnap { docs: Snap[]; metadata: { fromCache: boolean } }
interface DocRef { set(d: Json): Promise<void>; update(d: Json): Promise<void>; delete(): Promise<void> }
interface Collection { doc(id: string): DocRef; onSnapshot(next: (s: QuerySnap) => void, error?: (e: { code: string }) => void): () => void }

interface Claude { use(name: string): Promise<unknown> }
export const claude = (globalThis as unknown as { claude?: Claude }).claude

export type StoreState = 'connecting' | 'slow' | 'ready' | 'unavailable'

const LOCAL_KEY = 'leveling-system-dev'
const isLocalhost = /^(localhost|127\.0\.0\.1)$/.test(globalThis.location?.hostname ?? '')

let docs: Docs = new Map()
let state: StoreState = 'connecting'
let collection: Collection | null = null
let writing = 0
let arrived: Docs | null = null
const touched = new Set<string>()
let queue: Promise<unknown> = Promise.resolve()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

let markReady!: () => void
const ready = new Promise<void>((resolve) => { markReady = resolve })

export const getDocs = () => docs
export const getState = () => state
export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function setState(next: StoreState) {
  if (state === next) return
  state = next
  if (next === 'ready') markReady()
  emit()
}

export function merge(base: Json | undefined, patch: Json): Json {
  const out: Json = { ...base }
  for (const [k, v] of Object.entries(patch)) {
    const old = out[k]
    out[k] = v && typeof v === 'object' && !Array.isArray(v)
      ? merge(old && typeof old === 'object' && !Array.isArray(old) ? (old as Json) : undefined, v as Json)
      : v
  }
  return out
}

let started = false
export function startStore() {
  if (started) return
  started = true
  if (!claude && isLocalhost) {
    try { docs = new Map(Object.entries(JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}'))) } catch { /* start empty */ }
    setState('ready')
    return
  }
  void connect()
}

async function connect() {
  const timer = setTimeout(() => { if (state === 'connecting') setState('slow') }, 10_000)
  try {
    const [db, user] = (await Promise.all([claude?.use('db'), claude?.use('user')])) as [
      { collection(p: string): Collection } | null | undefined, { id(): Promise<string | null> } | null | undefined]
    const id = await user?.id()
    if (!db || !id) { clearTimeout(timer); setState('unavailable'); return }
    collection = db.collection(`data/users/${id}`)
    collection.onSnapshot(
      (snap) => {
        if (snap.metadata.fromCache && state === 'ready') return
        const next: Docs = new Map()
        let changed = snap.docs.length !== docs.size
        for (const d of snap.docs) {
          const data = d.data() ?? {}
          next.set(d.id, data)
          if (!changed && docs.get(d.id) !== data && JSON.stringify(docs.get(d.id)) !== JSON.stringify(data)) changed = true
        }
        // Mid-write, keep what this page has applied and take over the rest once it is done.
        if (writing) { arrived = next; return }
        docs = next
        if (snap.metadata.fromCache) return
        clearTimeout(timer)
        if (state !== 'ready') setState('ready')
        else if (changed) emit()
      },
      () => { clearTimeout(timer); setState('unavailable') },
    )
  } catch {
    clearTimeout(timer)
    setState('unavailable')
  }
}

/** Run a change after earlier ones have been saved, and only once the stored data has been read. */
export function exclusive<T>(job: () => Promise<T>): Promise<T> {
  const run = async () => {
    if (state !== 'ready') {
      await Promise.race([ready, new Promise((_, no) => setTimeout(() => no(new Error('Storage is not reachable')), 10_000))])
    }
    return job()
  }
  const result = queue.then(run, run)
  queue = result.catch(() => {})
  return result
}

/** Save patches one document at a time, in the order given. Call inside `exclusive`. */
export async function save(patches: [string, Json][]) {
  writing++
  patches.forEach(([id]) => touched.add(id))
  try {
    for (const [id, patch] of patches) {
      const known = docs.has(id)
      const next = merge(docs.get(id), patch)
      if (collection) {
        const ref = collection.doc(id)
        const write = () => (known ? ref.update(patch) : ref.set(patch))
        try { await write() } catch (e) {
          if ((e as { code?: string }).code !== 'unavailable') throw e
          await new Promise((r) => setTimeout(r, 400 + Math.random() * 600))
          await write()
        }
      }
      docs = new Map(docs).set(id, next)
      saveLocal()
    }
  } finally { doneWriting() }
}

function doneWriting() {
  if (--writing) return
  if (arrived) {
    let changed = false
    const next = new Map(docs)
    for (const [id, data] of arrived) {
      if (touched.has(id) || JSON.stringify(docs.get(id)) === JSON.stringify(data)) continue
      next.set(id, data)
      changed = true
    }
    docs = next
    arrived = null
    if (changed) emit()
  }
  touched.clear()
}

function saveLocal() {
  if (!collection && isLocalhost) localStorage.setItem(LOCAL_KEY, JSON.stringify(Object.fromEntries(docs)))
}

export async function replaceAll(next: Docs) {
  writing++
  try {
    if (collection) {
      for (const [id, data] of next) await collection.doc(id).set(data)
      for (const id of docs.keys()) if (!next.has(id)) await collection.doc(id).delete()
    }
    docs = next
    arrived = null
    saveLocal()
  } finally { doneWriting() }
  emit()
}

// ---- reading documents ----

const TASK_DOC = /^w\d+(-\d+)?$/
export const isDocId = (id: string) => TASK_DOC.test(id) || id === 'goals' || id === 'profile'

export function readTasks(source: Docs = docs) {
  const tasks = new Map<number, StoredTask>()
  const home = new Map<number, string>()
  for (const [id, doc] of source) {
    if (!TASK_DOC.test(id)) continue
    for (const t of Object.values((doc.tasks ?? {}) as Record<string, StoredTask | null>)) {
      if (t) { tasks.set(t.id, t); home.set(t.id, id) }
    }
  }
  return { tasks, home }
}
export const readGoals = () => Object.values((docs.get('goals')?.goals ?? {}) as Record<string, StoredGoal>)
export const readProfile = () => (docs.get('profile') ?? {}) as { badges?: Record<string, string>; language?: string; name?: string }

// A document may hold 256 KiB; start a second one for the week well before that.
const FULL = 170_000
export function docForNewTask(due: string): string {
  const week = `w${Math.floor(Date.parse(due) / (7 * 86_400_000))}`
  for (let n = 0; ; n++) {
    const id = n ? `${week}-${n}` : week
    const doc = docs.get(id)
    if (!doc || new Blob([JSON.stringify(doc)]).size < FULL) return id
  }
}
