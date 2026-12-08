import type { ReactNode } from 'react'
import { useQuest } from '../store/quest'

/** The choices of a skill `<select>`. The item's own skill stays on offer when archived. */
export function SkillOptions({ current }: { current: string | null }): ReactNode {
  const skills = useQuest((s) => s.data!.skills)
  return (
    <>
      <option value="">None</option>
      {skills
        .filter((s) => !s.archived || s.id === current)
        .map((s) => (
          <option key={s.id} value={s.id}>
            {s.archived ? `${s.name} (archived)` : s.name}
          </option>
        ))}
    </>
  )
}
