import type { XpEvent } from '../schema'

/** Total XP needed to reach the start of level L. */
export function levelStart(level: number): number {
  return 100 * (level - 1) + 25 * (level - 1) * (level - 2)
}

/** XP needed to go from level L to L+1. */
export function levelCost(level: number): number {
  return 100 + 50 * (level - 1)
}

export function levelFor(totalXp: number): number {
  let level = 1
  while (levelStart(level + 1) <= totalXp) level++
  return level
}

export function rankFor(level: number): string {
  if (level >= 20) return 'Hireable AI Engineer'
  if (level >= 15) return 'Agent Architect'
  if (level >= 10) return 'RAG Ranger'
  if (level >= 5) return 'Agent Tinkerer'
  return 'Prompt Apprentice'
}

export function skillLevel(skillXp: number): number {
  return Math.floor(skillXp / 100) + 1
}

function byCreated(a: XpEvent, b: XpEvent): number {
  return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0
}

/** Running total in createdAt order, floored at 0 after each event. */
export function runningTotal(events: readonly XpEvent[]): number {
  let total = 0
  for (const e of [...events].sort(byCreated)) total = Math.max(0, total + e.amount)
  return total
}

export function totalXp(events: readonly XpEvent[]): number {
  return runningTotal(events)
}

export function skillXp(events: readonly XpEvent[], skillId: string): number {
  return runningTotal(events.filter((e) => e.skillId === skillId))
}

export interface LevelProgress {
  total: number
  level: number
  rank: string
  into: number
  need: number
}

export function progressFor(events: readonly XpEvent[]): LevelProgress {
  const total = totalXp(events)
  const level = levelFor(total)
  return {
    total,
    level,
    rank: rankFor(level),
    into: total - levelStart(level),
    need: levelCost(level)
  }
}
