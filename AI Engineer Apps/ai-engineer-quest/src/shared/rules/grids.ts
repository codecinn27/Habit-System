// Selectors behind the Today, Week, Month and Year habit grids. Weeks start on Monday.
import type { Habit } from '../schema'
import { addDays, daysBetween, formatDay, parseDay } from './dates'
import { isRestDay, requiredOn } from './habits'

export type CellState = 'done' | 'open' | 'missed' | 'rest' | 'off' | 'future'

/** What one habit's square shows for one day. A tick always shows, even if it counts for nothing. */
export function cellState(
  habit: Habit,
  restDays: readonly string[],
  day: string,
  today: string
): CellState {
  if (habit.doneDays.includes(day)) return 'done'
  if (day > today) return 'future'
  if (isRestDay(restDays, day)) return 'rest'
  if (requiredOn([habit], day).length === 0) return 'off'
  return day === today ? 'open' : 'missed'
}

export interface Rate {
  done: number
  required: number
  /** null when nothing was required yet */
  pct: number | null
}

/**
 * Ticks out of required habit days in `days`, up to and including today.
 * Rest days, future days and days a habit was not required are left out.
 */
export function rateFor(
  habits: readonly Habit[],
  restDays: readonly string[],
  days: readonly string[],
  today: string
): Rate {
  let done = 0
  let required = 0
  for (const day of days) {
    if (day > today || isRestDay(restDays, day)) continue
    for (const h of requiredOn(habits, day)) {
      required++
      if (h.doneDays.includes(day)) done++
    }
  }
  return { done, required, pct: required === 0 ? null : Math.round((100 * done) / required) }
}

/** 0 for Monday up to 6 for Sunday. */
export function weekdayIndex(day: string): number {
  const { y, m, d } = parseDay(day)
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
}

export function weekDays(day: string): string[] {
  const monday = addDays(day, -weekdayIndex(day))
  return daysBetween(monday, addDays(monday, 6))
}

export function monthDays(day: string): string[] {
  const { y, m } = parseDay(day)
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return daysBetween(formatDay(y, m, 1), formatDay(y, m, last))
}

export function yearDays(day: string): string[] {
  const { y } = parseDay(day)
  return daysBetween(formatDay(y, 1, 1), formatDay(y, 12, 31))
}
