/** How excited the rift is. Events push it up; the scene lets it settle. */
export const rift = { energy: 0 }
export const surge = (amount: number) => { rift.energy = Math.min(2.2, rift.energy + amount) }
