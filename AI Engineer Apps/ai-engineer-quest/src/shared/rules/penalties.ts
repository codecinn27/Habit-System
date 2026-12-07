import type { Habit, QuestData } from '../schema'
import { requiredOn, isRestDay } from './habits'
import { levelFor, levelStart } from './xp'

export function missedOn(data: Pick<QuestData, 'habits' | 'restDays'>, day: string): Habit[] {
  if (isRestDay(data.restDays, day)) return []
  return requiredOn(data.habits, day).filter((h) => !h.doneDays.includes(day))
}

/** Raw penalty for a set of missed habits: floor(xp / 2) each. */
export function rawPenalty(missed: readonly Habit[]): number {
  return missed.reduce((sum, h) => sum + Math.floor(h.xp / 2), 0)
}

/** Capped so total XP never falls below the start of the current level. */
export function cappedPenalty(raw: number, totalXp: number): number {
  const floor = levelStart(levelFor(totalXp))
  return Math.max(0, Math.min(raw, totalXp - floor))
}
