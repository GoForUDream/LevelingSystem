/** A suit of armour with nothing but darkness in it. */
export type Suit = 'pike' | 'warden' | 'reaper'
export const SUIT_SIZE: Record<Suit, number> = { pike: 0.98, warden: 1.06, reaper: 1.62 }
/** The light of dying embers: the colour of everything the Ashbearer commands, whatever gate he stands at. */
export const EMBER = '#f0b878'
/** The Hollow Mail, the hero's army: [least form of the hero, suit, x, z in metres]. They join one after another. */
export const LEGION: [number, Suit, number, number][] = [
  [2, 'pike', 1.2, -1.0], [3, 'pike', -1.62, -1.15], [5, 'warden', -0.78, -1.75], [6, 'pike', 1.75, -1.6], [7, 'warden', 1.05, -2.1], [8, 'pike', -2.2, -1.9], [10, 'warden', -1.75, -2.35], [11, 'reaper', 0.12, -2.45],
]
