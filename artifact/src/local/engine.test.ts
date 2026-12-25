// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildNext, computeProgress, computeStats, earnedBadges, nextOccurrence, overdueChanges, type StoredTask } from './engine'

const at = (day: number, h = 23, m = 59) => new Date(2026, 11, day, h, m, 59, 999)
let id = 0
const task = (over: Partial<StoredTask>): StoredTask => ({
  id: ++id, title: 't', status: 'TODO', importance: 'MEDIUM', exp_value: 50, due_date: at(10).toISOString(), created_at: at(1).toISOString(), ...over,
})
const done = (when: Date, over: Partial<StoredTask> = {}) =>
  task({ status: 'COMPLETED', completed_at: when.toISOString(), exp_earned: 50, due_date: at(when.getDate()).toISOString(), ...over })
const map = (...list: StoredTask[]) => new Map(list.map((t) => [t.id, t]))

describe('engine', () => {
  it('every day a repeating quest is missed costs its EXP, and today gets a live copy', () => {
    const t = task({ is_recurring: true, recurrence_type: 'DAILY' })
    const changed = overdueChanges(map(t), at(13, 9))
    expect(changed.map((c) => [c.status, new Date(c.due_date!).getDate()])).toEqual([['OVERDUE', 10], ['OVERDUE', 11], ['OVERDUE', 12], ['TODO', 13]])
    expect(overdueChanges(new Map([...map(t), ...map(...changed)]), at(13, 10))).toEqual([])
  })
  it('does not recreate a next quest that already exists', () => {
    const t = task({ is_recurring: true, recurrence_type: 'DAILY' })
    const next = { ...buildNext(t, at(10))!, status: 'COMPLETED' as const, completed_at: at(11, 8).toISOString() }
    expect(overdueChanges(map(t, next), at(11, 9)).map((c) => c.id)).toEqual([t.id])
  })
  it('EXP never drops below zero, in the order things happened', () => {
    const p = computeProgress(map(
      task({ status: 'OVERDUE', exp_penalty: 200, failed_at: at(2).toISOString() }), done(at(3, 12)),
      task({ status: 'CANCELLED', exp_penalty: 10, cancelled_at: at(4).toISOString() })), [], at(5, 9))
    expect(p.total_exp).toBe(40)
  })
  it('counts streaks, comebacks, early, late and perfect days', () => {
    const list = map(done(at(1, 6)), done(at(2, 22)), done(at(3, 12)), done(at(10, 12)))
    const p = computeProgress(list, [], at(11, 9))
    expect(p).toMatchObject({ longest_streak: 3, current_streak: 1, longest_inactive_days: 7, early_bird_count: 1, night_owl_count: 1, perfect_days: 4 })
    expect(earnedBadges(p).sort()).toEqual(['comeback_d', 'comeback_e', 'perfect_day_e', 'streak_e'])
    expect(computeProgress(list, [], at(12, 9)).current_streak).toBe(0)
  })
  it('stats add up', () => {
    const list = map(done(at(3, 12)), done(at(4, 12)), task({ status: 'OVERDUE', exp_penalty: 50, failed_at: at(4).toISOString() }))
    const s = computeStats(list, computeProgress(list, [], at(5, 9)), at(1, 8), '7d', at(5, 9))
    expect(s.timeline).toHaveLength(7)
    expect(s).toMatchObject({ total_tasks_completed: 2, net_exp_change: 50, completion_rate: 66.7, account_age_days: 4, most_productive_hour: 12 })
  })
  it('steps over month ends', () => {
    const t = task({ is_recurring: true, recurrence_type: 'MONTHLY', recurrence_days: [-1], due_date: new Date(2027, 0, 31, 23, 59).toISOString() })
    expect(nextOccurrence(t)!.getDate()).toBe(28)
  })
})
