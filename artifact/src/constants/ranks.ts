import { RANKS } from '@/local/engine'

/** Two colours per title: they light the rift, the city and the level frame. */
const COLORS: [string, string][] = [
  ['#5cc8ff', '#2b4fd8'], ['#4df0c0', '#1273a8'], ['#4fa8ff', '#6a3df0'], ['#ff9a4d', '#c22f5c'],
  ['#ff6f91', '#7a2be0'], ['#ffd166', '#d1495b'], ['#59e1ff', '#7b3ff2'], ['#b48cff', '#3b5bff'],
  ['#c77dff', '#e0367f'], ['#ff7ae0', '#4b3bff'], ['#ffe27a', '#ff5e3a'], ['#ff5470', '#6b1fd6'],
]

export const RANK_LADDER = RANKS.map(([min, title, theme], i) => ({
  min, title, theme, max: (RANKS[i + 1]?.[0] ?? 101) - 1, color: COLORS[i][0], deep: COLORS[i][1],
}))
/** How the warrior looks at a level. */
export const lookAt = (level: number) => {
  const rank = rankAt(level)
  return { form: RANK_LADDER.indexOf(rank), level, color: rank.color }
}
export const rankAt = (level: number) => [...RANK_LADDER].reverse().find((r) => level >= r.min) ?? RANK_LADDER[0]
