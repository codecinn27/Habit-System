import type { Habit, QuestData } from '../schema'
import { addDays, monthOf } from './dates'

/** Habits that must be done on day D. */
export function requiredOn(habits: readonly Habit[], day: string): Habit[] {
  return habits.filter((h) => h.startDay <= day && (h.deletedDay === null || day < h.deletedDay))
}

export function isRestDay(restDays: readonly string[], day: string): boolean {
  return restDays.includes(day)
}

/** At least one required habit, all done, and not a rest day. */
export function isPerfect(data: Pick<QuestData, 'habits' | 'restDays'>, day: string): boolean {
  if (isRestDay(data.restDays, day)) return false
  const req = requiredOn(data.habits, day)
  return req.length > 0 && req.every((h) => h.doneDays.includes(day))
}

export const REST_DAYS_PER_MONTH = 2

export function restDaysUsed(restDays: readonly string[], month: string): number {
  return restDays.filter((d) => monthOf(d) === month).length
}

export function restDaysLeft(restDays: readonly string[], month: string): number {
  return Math.max(0, REST_DAYS_PER_MONTH - restDaysUsed(restDays, month))
}

/**
 * Overall streak (the flame). Walk back from today if today is perfect, else yesterday.
 * Rest days and days with no required habits pause; a perfect day adds 1; anything else stops.
 */
export function overallStreak(data: Pick<QuestData, 'habits' | 'restDays'>, today: string): number {
  if (data.habits.length === 0) return 0
  const first = data.habits.reduce(
    (m, h) => (h.startDay < m ? h.startDay : m),
    data.habits[0].startDay
  )
  let day = isPerfect(data, today) ? today : addDays(today, -1)
  let streak = 0
  while (day >= first) {
    if (isPerfect(data, day)) streak++
    else if (isRestDay(data.restDays, day) || requiredOn(data.habits, day).length === 0) {
      // paused
    } else break
    day = addDays(day, -1)
  }
  return streak
}
