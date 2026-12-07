import { useState, type ReactNode } from 'react'
import type { Habit } from '@shared/schema'
import {
  bestStreak,
  cellState,
  dashboardStats,
  fiveWeekSummary,
  habitStreak,
  lastFiveWeeks,
  listedHabits,
  monthOf,
  rate30,
  restDaysLeft,
  REST_DAYS_PER_MONTH,
  todayLine,
  type CellState
} from '@shared/rules'
import { useQuest } from '../store/quest'
import { HabitFields, type HabitDraft } from '../components/HabitFields'
import { Button } from '../components/ui'

// ---- pixel icons ----

const ICONS = {
  flame: {
    box: '0 0 8 9',
    d: 'M3 0h1v1H3zM3 1h2v1H3zM2 2h3v1H2zM6 2h1v1H6zM2 3h5v1H2zM1 4h6v1H1zM1 5h3v1H1zM5 5h3v1H5zM0 6h3v1H0zM5 6h3v1H5zM1 7h2v1H1zM5 7h2v1H5zM2 8h4v1H2z'
  },
  check: {
    box: '0 0 8 6',
    d: 'M7 0h1v1H7zM6 1h2v1H6zM0 2h1v1H0zM5 2h2v1H5zM0 3h2v1H0zM4 3h2v1H4zM1 4h4v1H1zM2 5h2v1H2z'
  },
  pencil: {
    box: '0 0 8 8',
    d: 'M6 0h2v1H6zM5 1h3v1H5zM4 2h3v1H4zM3 3h3v1H3zM2 4h3v1H2zM2 5h2v1H2zM1 6h1v1H1zM0 7h1v1H0z'
  },
  trash: { box: '0 0 7 8', d: 'M2 0h3v1H2zM0 1h7v1H0zM1 2h1v5H1zM5 2h1v5H5zM3 3h1v3H3zM1 7h5v1H1z' }
}

function Icon({ name, className }: { name: keyof typeof ICONS; className: string }): ReactNode {
  return (
    <svg
      aria-hidden="true"
      viewBox={ICONS[name].box}
      fill="currentColor"
      shapeRendering="crispEdges"
      className={`shrink-0 ${className}`}
    >
      <path d={ICONS[name].d} />
    </svg>
  )
}

// ---- stats ----

function StatCard({
  label,
  value,
  note
}: {
  label: string
  value: ReactNode
  note: string
}): ReactNode {
  return (
    <div className="flex flex-col gap-0.5 border-2 border-line bg-panel px-4 py-3.5">
      <span className="font-pixel text-xs text-muted">{label}</span>
      <span className="flex items-center gap-2 font-pixel text-3xl">{value}</span>
      <span className="text-sm text-muted">{note}</span>
    </div>
  )
}

function Stats(): ReactNode {
  const data = useQuest((s) => s.data)!
  const today = useQuest((s) => s.today)
  const stats = dashboardStats(data, today)
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3.5">
      <StatCard
        label="TODAY"
        value={`${stats.done}/${stats.required}`}
        note={todayLine(data, today)}
      />
      <StatCard
        label="PERFECT DAYS"
        value={stats.perfectDays}
        note="every habit done, this month"
      />
      <StatCard
        label="30 DAY RATE"
        value={stats.rate === null ? 'new' : `${stats.rate}%`}
        note="average across all habits"
      />
      <StatCard
        label="LONGEST STREAK"
        value={
          <>
            <Icon name="flame" className="size-7 text-primary" />
            {stats.longestStreak}
          </>
        }
        note="days in a row, running now"
      />
    </div>
  )
}

// ---- add form ----

function AddHabit(): ReactNode {
  const addHabit = useQuest((s) => s.addHabit)
  const [draft, setDraft] = useState<HabitDraft>({ name: '', xp: 15, skillId: null })
  const [error, setError] = useState<string | null>(null)
  return (
    <form
      aria-label="Add a habit"
      className="flex flex-wrap items-end gap-2.5 border-2 border-dashed border-muted bg-panel p-3"
      onSubmit={(e) => {
        e.preventDefault()
        const problem = addHabit(draft)
        setError(problem)
        if (!problem) setDraft({ ...draft, name: '' })
      }}
    >
      <HabitFields
        nameLabel="New habit"
        draft={draft}
        onChange={(next) => {
          setDraft(next)
          setError(null)
        }}
      />
      <Button variant="primary" type="submit" className="h-11">
        + Add habit
      </Button>
      {error && (
        <p role="alert" className="basis-full text-danger">
          {error}
        </p>
      )}
    </form>
  )
}

// ---- one habit ----

const SQUARE: Record<CellState, string> = {
  done: 'bg-done',
  rest: 'bg-rest',
  off: 'border border-dashed border-line',
  future: 'border border-dashed border-line',
  missed: 'bg-missed',
  open: 'bg-missed'
}

const ICON_BUTTON = 'flex size-11 items-center justify-center border-2 border-line'

function Figure({ label, children }: { label: string; children: ReactNode }): ReactNode {
  return (
    <div className="flex min-w-14 flex-col-reverse items-center">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="flex items-center gap-1 font-pixel text-lg">{children}</dd>
    </div>
  )
}

/** Edit and delete, with the inline "Delete? Yes / No". */
function RowActions({ habit }: { habit: Habit }): ReactNode {
  const setEditing = useQuest((s) => s.setEditingHabit)
  const deleteHabit = useQuest((s) => s.deleteHabit)
  // 'kept' and 'removed' remember the answer, so focus lands on a button that is still there
  const [step, setStep] = useState<'idle' | 'asking' | 'kept' | 'removed'>('idle')

  if (step === 'asking')
    return (
      <div
        role="group"
        aria-label={`Delete ${habit.name}?`}
        className="flex min-w-24 items-center justify-end gap-1.5"
      >
        <span className="text-sm">Delete?</span>
        <Button
          className="border-ink! bg-danger! text-card!"
          onClick={() => {
            deleteHabit(habit.id)
            setStep('removed')
          }}
        >
          Yes
        </Button>
        <Button autoFocus onClick={() => setStep('kept')}>
          No
        </Button>
      </div>
    )

  return (
    <div className="flex min-w-24 items-center gap-1.5">
      <button
        type="button"
        id={`edit-habit-${habit.id}`}
        autoFocus={step === 'removed'}
        onClick={() => setEditing(habit.id)}
        aria-label={`Edit ${habit.name}`}
        className={ICON_BUTTON}
      >
        <Icon name="pencil" className="size-4" />
      </button>
      {habit.deletedDay === null && (
        <button
          type="button"
          autoFocus={step === 'kept'}
          onClick={() => setStep('asking')}
          aria-label={`Delete ${habit.name}`}
          className={`${ICON_BUTTON} text-danger`}
        >
          <Icon name="trash" className="size-4" />
        </button>
      )}
    </div>
  )
}

function HabitRow({ habit }: { habit: Habit }): ReactNode {
  const data = useQuest((s) => s.data)!
  const today = useQuest((s) => s.today)
  const toggle = useQuest((s) => s.toggleHabitToday)
  const done = habit.doneDays.includes(today)
  const skill = data.skills.find((s) => s.id === habit.skillId)
  const rate = rate30(habit, data.restDays, today).pct
  const tag =
    habit.deletedDay !== null
      ? 'removed after today'
      : habit.startDay > today
        ? 'starts tomorrow'
        : null

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-3 border-b-2 border-dotted border-line py-3">
      <button
        type="button"
        onClick={() => toggle(habit.id)}
        aria-pressed={done}
        aria-label={`Done today: ${habit.name}`}
        className={`flex size-12 shrink-0 items-center justify-center border-2 border-ink text-card ${
          done ? 'bg-done' : 'bg-card'
        }`}
      >
        {done && <Icon name="check" className="size-6" />}
      </button>

      <div className="flex min-w-0 flex-[1_1_150px] flex-col items-start gap-0.5">
        <span className="text-lg font-semibold wrap-anywhere">{habit.name}</span>
        <span className="text-sm text-muted">+{habit.xp} XP per check</span>
        {skill && <span className="bg-teal-soft px-1.5 text-xs text-teal-ink">{skill.name}</span>}
        {tag && <span className="border-2 border-danger px-1.5 text-xs text-danger">{tag}</span>}
      </div>

      <div
        role="img"
        aria-label={fiveWeekSummary(habit, data.restDays, today)}
        className="max-w-full overflow-x-auto p-0.5"
      >
        <div className="grid grid-cols-[repeat(35,12px)] gap-[3px]">
          {lastFiveWeeks(today).map((day) => (
            <span
              key={day}
              className={`size-3 ${SQUARE[cellState(habit, data.restDays, day, today)]} ${
                day === today ? 'outline-2 outline-primary' : ''
              }`}
            />
          ))}
        </div>
      </div>

      <dl className="flex gap-2.5">
        <Figure label="streak">
          <Icon name="flame" className="size-4 text-danger" />
          <span className="text-danger">{habitStreak(habit, data.restDays, today)}</span>
        </Figure>
        <Figure label="best">{bestStreak(habit, data.restDays, today)}</Figure>
        <Figure label="30 days">{rate === null ? 'new' : `${rate}%`}</Figure>
      </dl>

      <RowActions habit={habit} />
    </li>
  )
}

// ---- list ----

const LEGEND = [
  ['done', SQUARE.done],
  ['missed', SQUARE.missed],
  ['rest day', SQUARE.rest],
  ['before it started', SQUARE.off],
  ['today', 'border-2 border-primary']
] as const

function HabitList({ habits }: { habits: Habit[] }): ReactNode {
  const restDays = useQuest((s) => s.data!.restDays)
  const today = useQuest((s) => s.today)
  const setRestDay = useQuest((s) => s.setRestDayToday)
  const resting = restDays.includes(today)
  const left = restDaysLeft(restDays, monthOf(today))

  return (
    <section aria-label="Your habits" className="border-2 border-line bg-panel px-4 pt-1 pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b-2 border-line py-3">
        <h2 className="font-pixel text-sm">YOUR HABITS</h2>
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted">
            {left} of {REST_DAYS_PER_MONTH} left this month
          </span>
          <Button
            className={resting ? 'border-ink! bg-rest!' : 'border-ink!'}
            disabled={!resting && left === 0}
            onClick={() => setRestDay(!resting)}
          >
            {resting ? 'Undo rest day' : 'Rest day today'}
          </Button>
        </div>
      </div>
      <ul>
        {habits.map((habit) => (
          <HabitRow key={habit.id} habit={habit} />
        ))}
      </ul>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 text-sm text-muted">
        {LEGEND.map(([label, className]) => (
          <span key={label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className={`size-3 ${className}`} />
            {label}
          </span>
        ))}
        <span>Each row shows the last 5 weeks, oldest on the left.</span>
      </p>
    </section>
  )
}

export function HabitsToday(): ReactNode {
  const allHabits = useQuest((s) => s.data!.habits)
  const today = useQuest((s) => s.today)
  const habits = listedHabits(allHabits, today)
  return (
    <>
      <Stats />
      <AddHabit />
      {habits.length === 0 ? (
        <p className="text-muted">No habits yet. Add your first one above.</p>
      ) : (
        <HabitList habits={habits} />
      )}
    </>
  )
}
