import type { Habit, QuestData, XpEvent } from '../schema'
import { addDays, daysBetween } from './dates'
import { isPerfect, isRestDay, restDaysLeft, requiredOn } from './habits'
import { cappedPenalty, missedOn, rawPenalty } from './penalties'
import { totalXp } from './xp'
import { monthOf } from './dates'

/** Things the pure rules need from the outside world. */
export interface Ctx {
  id: () => string
  /** Strictly increasing ISO timestamps, so event order is stable. */
  stamp: () => string
}

export function emptyData(yesterday: string): QuestData {
  return {
    schemaVersion: 1,
    settings: {
      dayResetHour: 4,
      lastProcessedDay: yesterday,
      resumeRole: 'AI Engineer at an SME',
      resumeOutput: 'bullets'
    },
    skills: [],
    habits: [],
    restDays: [],
    quests: [],
    records: [],
    dailyLogs: [],
    changes: [],
    xpEvents: [],
    monthFiles: {},
    recordsFile: null
  }
}

export function event(
  ctx: Ctx,
  e: Pick<XpEvent, 'day' | 'amount' | 'kind' | 'skillId' | 'refType' | 'refId' | 'note'>
): XpEvent {
  return { id: ctx.id(), createdAt: ctx.stamp(), ...e }
}

export function addHabit(
  data: QuestData,
  today: string,
  input: { name: string; xp: Habit['xp']; skillId: string | null },
  ctx: Ctx
): QuestData {
  const habit: Habit = {
    id: ctx.id(),
    name: input.name.trim(),
    xp: input.xp,
    skillId: input.skillId,
    createdDay: today,
    startDay: addDays(today, 1),
    deletedDay: null,
    doneDays: []
  }
  return { ...data, habits: [...data.habits, habit] }
}

/** Change a habit's name, XP or skill. XP already earned keeps its old amount. */
export function editHabit(
  data: QuestData,
  habitId: string,
  input: { name: string; xp: Habit['xp']; skillId: string | null }
): QuestData {
  const next = { name: input.name.trim(), xp: input.xp, skillId: input.skillId }
  return { ...data, habits: data.habits.map((h) => (h.id === habitId ? { ...h, ...next } : h)) }
}

/** Soft delete from tomorrow, so today still counts and past days never change. */
export function deleteHabit(data: QuestData, today: string, habitId: string): QuestData {
  return {
    ...data,
    habits: data.habits.map((h) =>
      h.id === habitId && h.deletedDay === null ? { ...h, deletedDay: addDays(today, 1) } : h
    )
  }
}

export interface Change {
  data: QuestData
  /** XP events added (positive or negative) by this change, for toasts. */
  added: XpEvent[]
  removed: XpEvent[]
}

/** Keep today's perfect_day event in step with whether today is perfect. */
function syncPerfectDay(
  data: QuestData,
  day: string,
  ctx: Ctx,
  added: XpEvent[],
  removed: XpEvent[]
): QuestData {
  const existing = data.xpEvents.find((e) => e.kind === 'perfect_day' && e.day === day)
  const perfect = isPerfect(data, day)
  if (perfect && !existing) {
    const ev = event(ctx, {
      day,
      amount: 50,
      kind: 'perfect_day',
      skillId: null,
      refType: 'day',
      refId: day,
      note: 'Perfect day'
    })
    added.push(ev)
    return { ...data, xpEvents: [...data.xpEvents, ev] }
  }
  if (!perfect && existing) {
    removed.push(existing)
    return { ...data, xpEvents: data.xpEvents.filter((e) => e.id !== existing.id) }
  }
  return data
}

/** The perfect day check that follows every change to today. */
export function checkPerfectDay(data: QuestData, today: string, ctx: Ctx): Change {
  const added: XpEvent[] = []
  const removed: XpEvent[] = []
  return { data: syncPerfectDay(data, today, ctx, added, removed), added, removed }
}

/** Tick or untick a habit for today. Untick deletes the matching XP event. */
export function toggleHabit(data: QuestData, today: string, habitId: string, ctx: Ctx): Change {
  const habit = data.habits.find((h) => h.id === habitId)
  if (!habit) return { data, added: [], removed: [] }
  const added: XpEvent[] = []
  const removed: XpEvent[] = []
  const done = habit.doneDays.includes(today)
  let next: QuestData
  if (done) {
    const match = data.xpEvents.find(
      (e) => e.kind === 'habit' && e.refId === habitId && e.day === today
    )
    if (match) removed.push(match)
    next = {
      ...data,
      habits: data.habits.map((h) =>
        h.id === habitId ? { ...h, doneDays: h.doneDays.filter((d) => d !== today) } : h
      ),
      xpEvents: data.xpEvents.filter((e) => e !== match)
    }
  } else {
    const ev = event(ctx, {
      day: today,
      amount: habit.xp,
      kind: 'habit',
      skillId: habit.skillId,
      refType: 'habit',
      refId: habitId,
      note: habit.name
    })
    added.push(ev)
    next = {
      ...data,
      habits: data.habits.map((h) =>
        h.id === habitId ? { ...h, doneDays: [...h.doneDays, today] } : h
      ),
      xpEvents: [...data.xpEvents, ev]
    }
  }
  next = syncPerfectDay(next, today, ctx, added, removed)
  return { data: next, added, removed }
}

/** Mark or unmark today as a rest day (max 2 a month). Removes today's +50 when marked. */
export function toggleRestDay(data: QuestData, day: string, ctx: Ctx): Change | null {
  const added: XpEvent[] = []
  const removed: XpEvent[] = []
  let next: QuestData
  if (isRestDay(data.restDays, day)) {
    next = { ...data, restDays: data.restDays.filter((d) => d !== day) }
  } else {
    if (restDaysLeft(data.restDays, monthOf(day)) <= 0) return null
    next = { ...data, restDays: [...data.restDays, day].sort() }
  }
  next = syncPerfectDay(next, day, ctx, added, removed)
  return { data: next, added, removed }
}

// ---- Day review ----

export interface ReviewDay {
  day: string
  missed: Habit[]
}

/** Past days still to settle: lastProcessedDay + 1 up to today - 1. */
export function unprocessedDays(data: QuestData, today: string): string[] {
  return daysBetween(addDays(data.settings.lastProcessedDay, 1), addDays(today, -1))
}

/** Days that need a question (something missed and not already a rest day). */
export function reviewDays(data: QuestData, today: string): ReviewDay[] {
  return unprocessedDays(data, today)
    .map((day) => ({ day, missed: missedOn(data, day) }))
    .filter((d) => d.missed.length > 0)
}

export interface ReviewChoices {
  /** day -> habit ids marked "I did it" */
  did: Record<string, string[]>
  /** days marked as rest days */
  rest: string[]
}

export interface ReviewSummary {
  days: number
  gained: number
  lost: number
  restUsed: number
}

/** Whether a rest-day set respects the monthly limit given what is already stored. */
export function restChoicesValid(data: QuestData, rest: readonly string[]): boolean {
  const months = new Map<string, number>()
  for (const d of rest)
    if (!isRestDay(data.restDays, d)) months.set(monthOf(d), (months.get(monthOf(d)) ?? 0) + 1)
  return [...months].every(([m, n]) => n <= restDaysLeft(data.restDays, m))
}

/** Settle every unprocessed day in order, once. Returns the new data and one summary. */
export function applyReview(
  data: QuestData,
  today: string,
  choices: ReviewChoices,
  ctx: Ctx
): { data: QuestData; summary: ReviewSummary } {
  const days = unprocessedDays(data, today)
  let cur = data
  const summary: ReviewSummary = { days: days.length, gained: 0, lost: 0, restUsed: 0 }
  for (const day of days) {
    const added: XpEvent[] = []
    const removed: XpEvent[] = []
    // rest day choice
    if (
      choices.rest.includes(day) &&
      !isRestDay(cur.restDays, day) &&
      restDaysLeft(cur.restDays, monthOf(day)) > 0
    ) {
      cur = { ...cur, restDays: [...cur.restDays, day].sort() }
      summary.restUsed++
    }
    // forgotten ticks
    for (const id of choices.did[day] ?? []) {
      const h = cur.habits.find((x) => x.id === id)
      if (!h || h.doneDays.includes(day) || !requiredOn(cur.habits, day).some((x) => x.id === id))
        continue
      const ev = event(ctx, {
        day,
        amount: h.xp,
        kind: 'habit',
        skillId: h.skillId,
        refType: 'habit',
        refId: h.id,
        note: h.name
      })
      added.push(ev)
      cur = {
        ...cur,
        habits: cur.habits.map((x) => (x.id === id ? { ...x, doneDays: [...x.doneDays, day] } : x)),
        xpEvents: [...cur.xpEvents, ev]
      }
      summary.gained += h.xp
    }
    cur = syncPerfectDay(cur, day, ctx, added, removed)
    for (const e of added) if (e.kind === 'perfect_day') summary.gained += e.amount
    // penalties, one event per day
    const missed = missedOn(cur, day)
    const raw = rawPenalty(missed)
    const amount = cappedPenalty(raw, totalXp(cur.xpEvents))
    if (amount > 0) {
      const ev = event(ctx, {
        day,
        amount: -amount,
        kind: 'penalty',
        skillId: null,
        refType: 'day',
        refId: day,
        note: `Missed: ${missed.map((h) => h.name).join(', ')}`
      })
      cur = { ...cur, xpEvents: [...cur.xpEvents, ev] }
      summary.lost += amount
    }
    cur = { ...cur, settings: { ...cur.settings, lastProcessedDay: day } }
  }
  return { data: cur, summary }
}
