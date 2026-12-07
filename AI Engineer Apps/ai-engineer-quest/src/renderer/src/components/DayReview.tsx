import { useMemo, useState, type ReactNode } from 'react'
import { dayLabel, monthOf, restDaysLeft, reviewDays, unprocessedDays } from '@shared/rules'
import { useQuest } from '../store/quest'
import { Button, Dialog } from './ui'

export function DayReview(): ReactNode {
  const data = useQuest((s) => s.data)!
  const today = useQuest((s) => s.today)
  const apply = useQuest((s) => s.applyReviewChoices)
  const days = useMemo(() => reviewDays(data, today), [data, today])
  const range = useMemo(() => unprocessedDays(data, today), [data, today])
  const [did, setDid] = useState<Record<string, string[]>>({})
  const [rest, setRest] = useState<string[]>([])

  const leftIn = (month: string): number =>
    restDaysLeft(data.restDays, month) - rest.filter((d) => monthOf(d) === month).length

  const toggleDid = (day: string, id: string): void =>
    setDid((m) => {
      const cur = m[day] ?? []
      return { ...m, [day]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] }
    })
  const toggleRest = (day: string): void =>
    setRest((r) => (r.includes(day) ? r.filter((d) => d !== day) : [...r, day]))

  return (
    <Dialog title="Day review">
      <p className="mb-4 text-sm text-muted">
        {dayLabel(range[0])}
        {range.length > 1 ? ` to ${dayLabel(range[range.length - 1])}` : ''}. Mark anything you did
        but forgot to tick, or use a rest day. Nothing changes until you press Apply.
      </p>
      <ul className="flex flex-col gap-4">
        {days.map(({ day, missed }) => {
          const isRest = rest.includes(day)
          const month = monthOf(day)
          const canRest = isRest || leftIn(month) > 0
          return (
            <li key={day} className="border-2 border-line bg-card p-3">
              <div className="flex items-center justify-between">
                <h3 className="font-pixel text-sm">{dayLabel(day)}</h3>
                <label className={`flex items-center gap-2 text-sm ${canRest ? '' : 'opacity-50'}`}>
                  <input
                    type="checkbox"
                    checked={isRest}
                    disabled={!canRest}
                    onChange={() => toggleRest(day)}
                    className="size-5"
                  />
                  Rest day ({Math.max(0, leftIn(month))} left in {month})
                </label>
              </div>
              <ul className="mt-2 flex flex-col gap-1">
                {missed.map((h) => (
                  <li key={h.id}>
                    <label className="flex min-h-10 items-center gap-2">
                      <input
                        type="checkbox"
                        className="size-5"
                        checked={(did[day] ?? []).includes(h.id)}
                        onChange={() => toggleDid(day, h.id)}
                      />
                      <span className="flex-1">
                        {h.name} <span className="text-muted">missed</span>
                      </span>
                      <span className="text-sm text-gold-ink">I did it · +{h.xp} XP</span>
                    </label>
                  </li>
                ))}
              </ul>
            </li>
          )
        })}
      </ul>
      <div className="mt-6 flex justify-between">
        <Button onClick={() => window.close()}>Quit</Button>
        <Button variant="primary" onClick={() => apply({ did, rest })}>
          Apply
        </Button>
      </div>
    </Dialog>
  )
}

export function ReviewSummaryDialog(): ReactNode {
  const s = useQuest((st) => st.reviewSummary)
  const close = useQuest((st) => st.dismissReviewSummary)
  if (!s) return null
  const parts = [`${s.days} day${s.days === 1 ? '' : 's'} settled`]
  if (s.gained > 0) parts.push(`+${s.gained} XP from forgotten ticks`)
  if (s.lost > 0) parts.push(`−${s.lost} XP penalties`)
  if (s.restUsed > 0) parts.push(`${s.restUsed} rest day${s.restUsed === 1 ? '' : 's'} used`)
  return (
    <Dialog title="Days settled">
      <p className="mb-6">{parts.join(' · ')}</p>
      <div className="flex justify-end">
        <Button variant="primary" onClick={close}>
          Continue
        </Button>
      </div>
    </Dialog>
  )
}
