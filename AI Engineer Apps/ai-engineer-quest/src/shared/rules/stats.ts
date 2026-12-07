// Selectors and checks behind the Habits Today tab.
import type { Habit, QuestData } from '../schema'
import { addDays, daysBetween, monthOf } from './dates'
import { rateFor, type Rate } from './grids'
import { isPerfect, isRestDay, requiredOn } from './habits'

export const HABIT_NAME_MAX = 60

/** Habits still on the lists: a deleted one stays until the end of the day it was deleted. */
export function listedHabits(habits: readonly Habit[], today: string): Habit[] {
  return habits.filter((h) => h.deletedDay === null || today < h.deletedDay)
}

/** Why a habit name can't be used, or null when it can. `selfId` is the habit being edited. */
export function habitNameError(
  habits: readonly Habit[],
  today: string,
  name: string,
  selfId?: string
): string | null {
  const wanted = name.trim().toLowerCase()
  if (!wanted) return 'Give the habit a name.'
  if (name.trim().length > HABIT_NAME_MAX)
    return `Keep the name to ${HABIT_NAME_MAX} characters or fewer.`
  const taken = listedHabits(habits, today).some(
    (h) => h.id !== selfId && h.name.toLowerCase() === wanted
  )
  return taken ? 'You already have a habit with that name.' : null
}

/**
 * Walk back from today: done adds 1, a rest day is skipped, a required day not done stops.
 * Today still being open does not break the run.
 */
export function habitStreak(habit: Habit, restDays: readonly string[], today: string): number {
  let streak = 0
  for (let day = today; day >= habit.startDay; day = addDays(day, -1)) {
    if (isRestDay(restDays, day) || requiredOn([habit], day).length === 0) continue
    if (habit.doneDays.includes(day)) streak++
    else if (day !== today) break
  }
  return streak
}

/** The longest such run in the habit's history. */
export function bestStreak(habit: Habit, restDays: readonly string[], today: string): number {
  let best = 0
  let run = 0
  for (const day of daysBetween(habit.startDay, today)) {
    if (isRestDay(restDays, day) || requiredOn([habit], day).length === 0) continue
    if (habit.doneDays.includes(day)) run++
    else if (day !== today) run = 0
    best = Math.max(best, run)
  }
  return best
}

/** Required days done over the 30 days ending yesterday. `pct` is null while the habit is new. */
export function rate30(habit: Habit, restDays: readonly string[], today: string): Rate {
  return rateFor([habit], restDays, daysBetween(addDays(today, -30), addDays(today, -1)), today)
}

/** The 35 days on a Today row, oldest first, ending today. */
export function lastFiveWeeks(today: string): string[] {
  return daysBetween(addDays(today, -34), today)
}

/** Accessible text for a row's grid. Today is left out: it is not over yet. */
export function fiveWeekSummary(habit: Habit, restDays: readonly string[], today: string): string {
  const past = lastFiveWeeks(today).slice(0, -1)
  const { done, required } = rateFor([habit], restDays, past, today)
  return required === 0
    ? 'Last 5 weeks: no required days yet'
    : `Last 5 weeks: ${done} of ${required} required days done`
}

export interface DashboardStats {
  done: number
  required: number
  /** perfect days in the current calendar month */
  perfectDays: number
  /** average 30 day rate; null when every habit is still new */
  rate: number | null
  longestStreak: number
}

export function dashboardStats(
  data: Pick<QuestData, 'habits' | 'restDays'>,
  today: string
): DashboardStats {
  const listed = listedHabits(data.habits, today)
  const required = requiredOn(data.habits, today)
  const rates = listed
    .map((h) => rate30(h, data.restDays, today).pct)
    .filter((pct): pct is number => pct !== null)
  const monthSoFar = daysBetween(`${monthOf(today)}-01`, today)
  return {
    done: required.filter((h) => h.doneDays.includes(today)).length,
    required: required.length,
    perfectDays: monthSoFar.filter((d) => isPerfect(data, d)).length,
    rate: rates.length === 0 ? null : Math.round(rates.reduce((a, b) => a + b, 0) / rates.length),
    longestStreak: Math.max(0, ...listed.map((h) => habitStreak(h, data.restDays, today)))
  }
}

/** 0 -> "12am", 4 -> "4am", 13 -> "1pm". */
export function hourLabel(hour: number): string {
  return `${hour % 12 || 12}${hour < 12 ? 'am' : 'pm'}`
}

/** The line under the TODAY number. */
export function todayLine(
  data: Pick<QuestData, 'habits' | 'restDays' | 'settings'>,
  today: string
): string {
  if (listedHabits(data.habits, today).length === 0) return 'add a habit to start'
  if (isRestDay(data.restDays, today)) return 'rest day, nothing is due'
  const { done, required } = dashboardStats(data, today)
  if (required === 0) return 'starts tomorrow'
  if (done === required) return 'all done for today'
  return `${required - done} left before ${hourLabel(data.settings.dayResetHour)}`
}
