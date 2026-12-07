import { useState, type ReactNode } from 'react'
import type { Habit } from '@shared/schema'
import { useQuest } from '../store/quest'
import { HabitFields, type HabitDraft } from './HabitFields'
import { Button, Dialog } from './ui'

export function EditHabit({ habit }: { habit: Habit }): ReactNode {
  const editHabit = useQuest((s) => s.editHabit)
  const setEditing = useQuest((s) => s.setEditingHabit)
  const [draft, setDraft] = useState<HabitDraft>({
    name: habit.name,
    xp: habit.xp,
    skillId: habit.skillId
  })
  const [error, setError] = useState<string | null>(null)

  const close = (): void => {
    setEditing(null)
    // back to the button that opened the dialog, once the page is no longer inert
    requestAnimationFrame(() => document.getElementById(`edit-habit-${habit.id}`)?.focus())
  }

  return (
    <Dialog title="Edit habit">
      <form
        className="flex flex-col gap-3"
        onKeyDown={(e) => {
          if (e.key === 'Escape') close()
        }}
        onSubmit={(e) => {
          e.preventDefault()
          const problem = editHabit(habit.id, draft)
          if (problem) setError(problem)
          else close()
        }}
      >
        {/* the fields stack here: their flex basis is meant for the wide add form */}
        <div className="flex flex-col gap-3 *:flex-none">
          <HabitFields
            nameLabel="Name"
            draft={draft}
            autoFocus
            onChange={(next) => {
              setDraft(next)
              setError(null)
            }}
          />
        </div>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <p className="text-sm text-muted">Changes apply from today. XP you already earned stays.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="primary">
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
