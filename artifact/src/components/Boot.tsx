import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

const TYPE_MS = 16
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** The start-up sequence. It also covers the time the saved data needs to load. */
export default function Boot({ ready, problem, name, onDone }: { ready: boolean; problem: string | null; name: string; onDone: () => void }) {
  const { t } = useTranslation()
  const lines = [t('boot.start'), t('boot.sync'), t('boot.welcome', { name })]
  const script = lines.join('\n')
  const [typed, setTyped] = useState(() => (calm() ? 1e4 : 0))
  const [closing, setClosing] = useState(false)
  // The welcome line only comes once the data really is there.
  const limit = ready ? script.length : lines[0].length + 1 + lines[1].length

  useEffect(() => {
    if (typed >= limit) return
    const wait = typed === 0 ? 420 : script[typed] === '\n' ? 130 : TYPE_MS, from = performance.now()
    // A busy device fires timers late: type as many letters as the time that really passed.
    const timer = setTimeout(() => setTyped((n) => Math.min(limit, n + 1 + Math.floor((performance.now() - from - wait) / TYPE_MS))), wait)
    return () => clearTimeout(timer)
  }, [typed, limit, script])
  useEffect(() => {
    if (!ready || typed < script.length || closing) return
    const timer = setTimeout(() => setClosing(true), calm() ? 0 : 420)
    return () => clearTimeout(timer)
  }, [ready, typed, script, closing])
  useEffect(() => {
    if (!closing) return
    const timer = setTimeout(onDone, calm() ? 0 : 300)
    return () => clearTimeout(timer)
  }, [closing, onDone])

  const shown = script.slice(0, Math.min(typed, limit)).split('\n')
  return (
    <div className={`boot ${closing ? 'boot-out' : ''}`} onClick={() => setTyped(script.length)}>
      <div className="boot-panel sys">
        <p className="brand text-2xl">Leveling System</p>
        <div className="mt-5 min-h-24 space-y-2 text-base text-sl-silver" aria-live="polite">
          {problem ? <p>{problem}</p> : shown.map((line, i) => (
            <p key={i} className={i === 2 ? 'text-white font-semibold' : ''}>
              {line}{i === shown.length - 1 && <span className="caret" />}
            </p>
          ))}
        </div>
        <div className="boot-bar"><i style={{ transform: `scaleX(${problem ? 0 : Math.min(1, typed / script.length)})` }} /></div>
      </div>
    </div>
  )
}
