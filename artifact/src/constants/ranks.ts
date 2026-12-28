import { RANKS } from '@/local/engine'

export const GATES = ['E', 'D', 'C', 'B', 'A', 'S'] as const
/** The light of each gate tier and the shadow behind it. Everything else on the page stays near black. */
const GATE_COLORS: [string, string][] = [
  ['#9db8cc', '#1d3040'], ['#46b8c4', '#0b3a44'], ['#4a93ff', '#0c2a6e'], ['#a07cff', '#2c1470'], ['#ff8f45', '#5c2207'], ['#ff3d55', '#4a0412'],
]

/** Two titles share each gate tier. */
export const RANK_LADDER = RANKS.map(([min, title, theme], i) => {
  const gate = Math.min(GATES.length - 1, Math.floor(i / 2))
  return { min, title, theme, max: (RANKS[i + 1]?.[0] ?? 101) - 1, gate, color: GATE_COLORS[gate][0], deep: GATE_COLORS[gate][1] }
})
/** How the warrior looks at a level. */
export const lookAt = (level: number) => {
  const rank = rankAt(level)
  return { form: RANK_LADDER.indexOf(rank), level, color: rank.color }
}
export const rankAt = (level: number) => [...RANK_LADDER].reverse().find((r) => level >= r.min) ?? RANK_LADDER[0]
