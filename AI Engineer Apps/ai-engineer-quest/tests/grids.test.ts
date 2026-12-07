import { describe, expect, it } from 'vitest'
import type { Habit } from '../src/shared/schema'
import { cellState, monthDays, rateFor, weekDays, yearDays } from '../src/shared/rules'

const habit = (over: Partial<Habit> = {}): Habit => ({
  id: 'a',
  name: 'Anki',
  xp: 20,
  skillId: null,
  createdDay: '2026-12-07',
  startDay: '2026-12-08',
  deletedDay: null,
  doneDays: [],
  ...over
})

describe('habit grids', () => {
  it('builds a Monday to Sunday week, a month and a year', () => {
    expect(weekDays('2026-12-13')[0]).toBe('2026-12-07')
    expect(weekDays('2026-12-07')[6]).toBe('2026-12-13')
    expect(monthDays('2027-02-10')).toHaveLength(28)
    expect(yearDays('2028-06-01')).toHaveLength(366)
  })

  it('leaves out future days, rest days and days before the habit started', () => {
    const h = habit({ doneDays: ['2026-12-07', '2026-12-08'] })
    const rate = rateFor([h], ['2026-12-09'], weekDays('2026-12-10'), '2026-12-10')
    expect(rate).toEqual({ done: 1, required: 2, pct: 50 })
  })

  it('has no percentage while nothing is required', () => {
    expect(rateFor([habit()], [], weekDays('2026-12-07'), '2026-12-07').pct).toBeNull()
  })

  it('pools habits and stops counting a deleted one', () => {
    const habits = [
      habit({ doneDays: ['2026-12-08'] }),
      habit({ id: 'b', deletedDay: '2026-12-09' })
    ]
    const rate = rateFor(habits, [], ['2026-12-08', '2026-12-09'], '2026-12-09')
    expect(rate).toEqual({ done: 1, required: 3, pct: 33 })
  })

  it('names each square', () => {
    const h = habit({ doneDays: ['2026-12-07'] })
    const state = (day: string): string => cellState(h, ['2026-12-09'], day, '2026-12-10')
    expect(['07', '08', '09', '10', '11', '06'].map((d) => state(`2026-12-${d}`))).toEqual([
      'done',
      'missed',
      'rest',
      'open',
      'future',
      'off'
    ])
  })
})
