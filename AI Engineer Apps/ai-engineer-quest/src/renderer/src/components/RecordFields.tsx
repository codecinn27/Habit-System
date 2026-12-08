import type { ReactNode } from 'react'
import {
  RECORD_TITLE_MAX,
  RECORD_TYPES,
  RECORD_XP_MAX,
  RECORD_XP_MIN,
  type RecordDraft,
  type RecordType
} from '@shared/rules'
import { SkillOptions } from './SkillOptions'

const FIELD = 'flex min-w-0 flex-col gap-1 text-sm text-muted'
const CONTROL = 'w-full min-w-0 border-2 border-ink bg-card px-2.5 text-base text-ink'
const INPUT = `h-11 ${CONTROL}`

/** The inputs shared by "Add past record" and the edit dialog. */
export function RecordFields({
  draft,
  onChange,
  withXp = false
}: {
  draft: RecordDraft
  onChange: (next: RecordDraft) => void
  withXp?: boolean
}): ReactNode {
  const set = (patch: Partial<RecordDraft>): void => onChange({ ...draft, ...patch })
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
      <label className={`${FIELD} col-span-full`}>
        Title
        <input
          value={draft.title}
          maxLength={RECORD_TITLE_MAX}
          autoFocus
          onChange={(e) => set({ title: e.target.value })}
          placeholder="e.g. FAQ chatbot for a client's website"
          className={INPUT}
        />
      </label>
      <label className={FIELD}>
        Type
        <select
          value={draft.type}
          onChange={(e) => set({ type: e.target.value as RecordType })}
          className={INPUT}
        >
          {Object.entries(RECORD_TYPES).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label className={FIELD}>
        Skill (optional)
        <select
          value={draft.skillId ?? ''}
          onChange={(e) => set({ skillId: e.target.value || null })}
          className={INPUT}
        >
          <SkillOptions current={draft.skillId} />
        </select>
      </label>
      <label className={FIELD}>
        Month and year
        <input
          type="month"
          value={draft.month}
          onChange={(e) => set({ month: e.target.value })}
          className={INPUT}
        />
      </label>
      <label className={FIELD}>
        Day (optional)
        <input
          type="number"
          min={1}
          max={31}
          value={draft.day}
          onChange={(e) => set({ day: e.target.value })}
          className={INPUT}
        />
      </label>
      {withXp && (
        <label className={FIELD}>
          XP ({RECORD_XP_MIN} to {RECORD_XP_MAX})
          <input
            type="number"
            min={RECORD_XP_MIN}
            max={RECORD_XP_MAX}
            value={draft.xp}
            onChange={(e) => set({ xp: e.target.value })}
            className={INPUT}
          />
        </label>
      )}
      <label className={`${FIELD} col-span-full`}>
        What did you learn or do?
        <textarea
          value={draft.learned}
          rows={3}
          onChange={(e) => set({ learned: e.target.value })}
          className={`${CONTROL} resize-y py-2`}
        />
      </label>
      <label className={FIELD}>
        What did you build? (optional)
        <input
          value={draft.built}
          onChange={(e) => set({ built: e.target.value })}
          placeholder="Demo, repo, workflow..."
          className={INPUT}
        />
      </label>
      <label className={FIELD}>
        Value for the company (optional)
        <input
          value={draft.value}
          onChange={(e) => set({ value: e.target.value })}
          placeholder="What changed for them?"
          className={INPUT}
        />
      </label>
      <label className={`${FIELD} col-span-full`}>
        Link (optional)
        <input
          value={draft.link}
          onChange={(e) => set({ link: e.target.value })}
          placeholder="https://..."
          className={INPUT}
        />
      </label>
    </div>
  )
}
