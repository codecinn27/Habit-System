import type { ReactNode } from 'react'
import { HABIT_NAME_MAX } from '@shared/rules'
import type { Habit } from '@shared/schema'
import { useQuest } from '../store/quest'

export interface HabitDraft {
  name: string
  xp: Habit['xp']
  skillId: string | null
}

const XPS = [10, 15, 20, 30] as const
const FIELD = 'flex flex-col gap-1 text-sm text-muted'
const CONTROL = 'h-11 w-full min-w-0 border-2 border-ink bg-card px-2.5 text-base text-ink'

/** The three inputs shared by the add form and the edit dialog. */
export function HabitFields({
  nameLabel,
  draft,
  onChange,
  autoFocus = false
}: {
  nameLabel: string
  draft: HabitDraft
  onChange: (next: HabitDraft) => void
  autoFocus?: boolean
}): ReactNode {
  const skills = useQuest((s) => s.data!.skills)
  // the habit's own skill stays on offer when archived, so saving never clears it silently
  const offered = skills.filter((s) => !s.archived || s.id === draft.skillId)
  return (
    <>
      <label className={`${FIELD} flex-[3_1_280px]`}>
        {nameLabel}
        <input
          value={draft.name}
          maxLength={HABIT_NAME_MAX}
          autoFocus={autoFocus}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
          placeholder="e.g. Solve one Python exercise"
          className={CONTROL}
        />
      </label>
      <label className={`${FIELD} flex-[1_1_130px]`}>
        XP per check
        <select
          value={draft.xp}
          onChange={(e) => onChange({ ...draft, xp: Number(e.target.value) as Habit['xp'] })}
          className={CONTROL}
        >
          {XPS.map((x) => (
            <option key={x} value={x}>
              {x} XP
            </option>
          ))}
        </select>
      </label>
      <label className={`${FIELD} flex-[1_1_180px]`}>
        Skill it trains (optional)
        <select
          value={draft.skillId ?? ''}
          onChange={(e) => onChange({ ...draft, skillId: e.target.value || null })}
          className={CONTROL}
        >
          <option value="">None</option>
          {offered.map((s) => (
            <option key={s.id} value={s.id}>
              {s.archived ? `${s.name} (archived)` : s.name}
            </option>
          ))}
        </select>
      </label>
    </>
  )
}
