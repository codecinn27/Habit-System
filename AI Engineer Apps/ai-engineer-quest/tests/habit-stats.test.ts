import { describe, expect, it } from 'vitest'
import type { Habit, QuestData } from '../src/shared/schema'
import {
  addDays,
  bestStreak,
  dashboardStats,
  deleteHabit,
  editHabit,
  emptyData,
  fiveWeekSummary,
  habitNameError,
  habitStreak,
  hourLabel,
  isPerfect,
  lastFiveWeeks,
  listedHabits,
  rate30,
  todayLine,
  toggleHabit,
  type Ctx
} from '../src/shared/rules'

const TODAY = '2026-12-10'
const habit = (over: Partial<Habit> = {}): Habit => ({
  id: 'a',
  name: 'Anki',
  xp: 20,
  skillId: null,
  createdDay: '2026-12-01',
  startDay: '2026-12-02',
  deletedDay: null,
  doneDays: [],
  ...over
})
const days = (...n: number[]): string[] => n.map((d) => `2026-12-${String(d).padStart(2, '0')}`)
const data = (habits: Habit[], restDays: string[] = []): QuestData => ({
  ...emptyData(addDays(TODAY, -1)),
  habits,
  restDays
})

let n = 0
const ctx: Ctx = {
  id: () => `id${++n}`,
  stamp: () => new Date(Date.UTC(2026, 0, 1, 0, 0, ++n)).toISOString()
}

describe('per habit streaks and rate (AC-3)', () => {
  it('keeps the run while today is open and adds today once ticked', () => {
    expect(habitStreak(habit({ doneDays: days(8, 9) }), [], TODAY)).toBe(2)
    expect(habitStreak(habit({ doneDays: days(8, 9, 10) }), [], TODAY)).toBe(3)
    expect(habitStreak(habit({ doneDays: days(8) }), [], TODAY)).toBe(0)
  })

  it('skips rest days, even ticked ones', () => {
    expect(habitStreak(habit({ doneDays: days(7, 9) }), days(8), TODAY)).toBe(2)
    expect(habitStreak(habit({ doneDays: days(7, 8, 9) }), days(8), TODAY)).toBe(2)
  })

  it('finds the longest run in the history', () => {
    expect(bestStreak(habit({ doneDays: days(2, 3, 4, 6, 9) }), [], TODAY)).toBe(3)
  })

  it('counts nothing for a tick on the creation day', () => {
    const h = habit({ createdDay: TODAY, startDay: addDays(TODAY, 1), doneDays: days(10) })
    expect(habitStreak(h, [], TODAY)).toBe(0)
    expect(bestStreak(h, [], TODAY)).toBe(0)
    expect(rate30(h, [], TODAY).pct).toBeNull()
  })

  it('rates the 30 days ending yesterday', () => {
    // required 2 to 9 December, one of them a rest day
    expect(rate30(habit({ doneDays: days(2, 3, 10) }), days(4), TODAY)).toEqual({
      done: 2,
      required: 7,
      pct: 29
    })
  })

  it('describes the 35 day grid without today', () => {
    expect(lastFiveWeeks(TODAY)).toHaveLength(35)
    expect(lastFiveWeeks(TODAY).at(-1)).toBe(TODAY)
    expect(fiveWeekSummary(habit({ doneDays: days(2) }), [], TODAY)).toBe(
      'Last 5 weeks: 1 of 8 required days done'
    )
  })
})

describe('dashboard stats (AC-1)', () => {
  it('counts today, perfect days this month, the average rate and the longest streak', () => {
    const a = habit({ doneDays: days(2, 3, 4, 5, 6, 7, 8, 9, 10) })
    const b = habit({ id: 'b', name: 'Read', doneDays: days(2, 3, 9) })
    const fresh = habit({ id: 'c', name: 'New', createdDay: TODAY, startDay: days(11)[0] })
    expect(dashboardStats(data([a, b, fresh]), TODAY)).toEqual({
      done: 1,
      required: 2,
      perfectDays: 3,
      rate: 69, // 100 and 38, the new habit left out
      longestStreak: 9
    })
  })

  it('words the line under TODAY', () => {
    expect(todayLine(data([]), TODAY)).toBe('add a habit to start')
    expect(todayLine(data([habit()], [TODAY]), TODAY)).toBe('rest day, nothing is due')
    expect(todayLine(data([habit({ startDay: days(11)[0] })]), TODAY)).toBe('starts tomorrow')
    expect(todayLine(data([habit({ doneDays: [TODAY] })]), TODAY)).toBe('all done for today')
    expect(todayLine(data([habit()]), TODAY)).toBe('1 left before 4am')
    expect([0, 4, 12, 13].map(hourLabel)).toEqual(['12am', '4am', '12pm', '1pm'])
  })
})

describe('add, edit and delete rules (AC-2, AC-5, AC-6)', () => {
  it('checks the name', () => {
    const habits = [habit()]
    expect(habitNameError(habits, TODAY, '  ')).toBe('Give the habit a name.')
    expect(habitNameError(habits, TODAY, 'x'.repeat(61))).toContain('60 characters')
    expect(habitNameError(habits, TODAY, 'x'.repeat(60))).toBeNull()
    expect(habitNameError(habits, TODAY, ' ANKI ')).toBe('You already have a habit with that name.')
    expect(habitNameError(habits, TODAY, 'anki', 'a')).toBeNull()
    expect(habitNameError([habit({ deletedDay: TODAY })], TODAY, 'Anki')).toBeNull()
  })

  it('leaves XP already earned alone when a habit is edited', () => {
    const ticked = toggleHabit(data([habit()]), TODAY, 'a', ctx).data
    const edited = editHabit(ticked, 'a', { name: ' Cards ', xp: 30, skillId: 'sk' })
    expect(edited.habits[0]).toMatchObject({ name: 'Cards', xp: 30, skillId: 'sk' })
    expect(edited.xpEvents).toEqual(ticked.xpEvents)
  })

  it('removes a deleted habit from tomorrow, and keeps today counting', () => {
    const after = deleteHabit(data([habit({ doneDays: days(9) })]), TODAY, 'a')
    expect(after.habits[0].deletedDay).toBe('2026-12-11')
    expect(listedHabits(after.habits, TODAY)).toHaveLength(1)
    expect(listedHabits(after.habits, '2026-12-11')).toHaveLength(0)
    expect(isPerfect(after, TODAY)).toBe(false)
    expect(isPerfect(after, days(9)[0])).toBe(true)
    expect(deleteHabit(after, '2026-12-12', 'a')).toEqual(after)
  })
})

describe('stat edges (AC-1, AC-3)', () => {
  it('keeps the best run across a rest day and while today is still open', () => {
    const h = habit({ doneDays: days(7, 9) })
    expect(bestStreak(h, days(8), TODAY)).toBe(2)
  })

  it('leaves a day 31 days back out of the 30 day rate', () => {
    const old = habit({ createdDay: '2026-10-01', startDay: '2026-10-02' })
    const oldest = addDays(TODAY, -30)
    expect(rate30({ ...old, doneDays: [addDays(TODAY, -31)] }, [], TODAY).done).toBe(0)
    expect(rate30({ ...old, doneDays: [oldest] }, [], TODAY)).toMatchObject({
      done: 1,
      required: 30
    })
  })

  it('says there are no required days yet for a habit that starts tomorrow', () => {
    const h = habit({ createdDay: TODAY, startDay: addDays(TODAY, 1) })
    expect(fiveWeekSummary(h, [], TODAY)).toBe('Last 5 weeks: no required days yet')
  })

  it('shows zeros and a "new" rate with no habits', () => {
    expect(dashboardStats(data([]), TODAY)).toEqual({
      done: 0,
      required: 0,
      perfectDays: 0,
      rate: null,
      longestStreak: 0
    })
  })

  it('counts perfect days from this month only, and never a rest day', () => {
    const h = habit({
      createdDay: '2026-11-01',
      startDay: '2026-11-02',
      doneDays: ['2026-11-30', ...days(1, 2)]
    })
    expect(dashboardStats(data([h], days(2)), TODAY).perfectDays).toBe(1)
  })

  it('reports the longest streak running now, not an older best', () => {
    const h = habit({ doneDays: days(2, 3, 4, 5, 9) })
    expect(dashboardStats(data([h]), TODAY).longestStreak).toBe(1)
  })

  it('drops a removed habit from the rate and streak once its last day is over', () => {
    const gone = habit({ deletedDay: TODAY, doneDays: days(8, 9) })
    expect(dashboardStats(data([gone]), TODAY)).toMatchObject({ rate: null, longestStreak: 0 })
  })

  it('words the TODAY line with the chosen reset hour', () => {
    const d = data([habit()])
    d.settings.dayResetHour = 13
    expect(todayLine(d, TODAY)).toBe('1 left before 1pm')
  })

  it('asks for a habit first, even on a rest day', () => {
    expect(todayLine(data([], [TODAY]), TODAY)).toBe('add a habit to start')
  })
})
