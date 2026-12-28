// Keeps the picture smooth: draws on an even beat of the screen, and trades sharpness for speed when frames run late.

const COMMON = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240, 360]
/** The screen's refresh rate from a run of frame gaps; the quicker ones tell, since late frames only ever stretch. */
export function refreshRate(gaps: number[]): number {
  const sorted = gaps.filter((g) => g > 1.5).sort((a, b) => a - b)
  if (sorted.length < 8) return 0
  const hz = 1000 / sorted[Math.floor(sorted.length * 0.4)]
  return COMMON.reduce((best, c) => (Math.abs(c - hz) < Math.abs(best - hz) ? c : best))
}
/** Draw on every n-th refresh, so that each picture stays up equally long: 144 Hz gives 72, 120 gives 60, 60 gives 60. */
export const beat = (hz: number) => Math.max(1, Math.floor(hz / 55))

export const SCALES = [0.55, 0.65, 0.75, 0.85, 1, 1.15, 1.3, 1.5]
export type Verdict = 'sharper' | 'softer' | 'much softer' | 'hopeless' | null

/** Watches frame times and says when to change sharpness. A step up that fails makes the next try wait longer. */
export class Governor {
  private seen: number[] = []
  private span = 0
  private good = 0
  private patience = 6000
  private notBefore = 0
  private raisedAt = -1e9
  private bad = 0

  /** Forget what was measured, e.g. after a pause or a change of size. */
  reset() { this.seen = []; this.span = 0; this.good = 0 }

  feed(now: number, gap: number, budget: number, gpu: number | null, up: number): Verdict {
    if (gap > 1500) { this.reset(); return null } // the page was away
    this.seen.push(gap)
    this.span += gap
    if (this.seen.length < 45 && (this.span < 900 || this.seen.length < 3)) return null // slow devices get their answer within a second
    this.span = 0
    const late = this.seen.filter((g) => g > budget * 1.35).length / this.seen.length, mean = this.seen.reduce((a, b) => a + b, 0) / this.seen.length
    this.seen = []
    if (late > 0.15) {
      if (now - this.raisedAt < 5000) this.patience = Math.min(120_000, this.patience * 2.5)
      this.notBefore = now + this.patience
      this.good = 0
      this.bad++
      return mean > 60 && this.bad > 5 ? 'hopeless' : mean > budget * 2 ? 'much softer' : 'softer'
    }
    this.bad = 0
    this.good = late < 0.04 ? this.good + 1 : 0
    // `up` is how many times more pixels the next step costs. With a GPU clock, only try what should fit.
    if (this.good >= 3 && now > this.notBefore && (gpu === null || gpu * up < budget * 0.62)) {
      this.good = 0
      this.raisedAt = now
      return 'sharper'
    }
    return null
  }
}
