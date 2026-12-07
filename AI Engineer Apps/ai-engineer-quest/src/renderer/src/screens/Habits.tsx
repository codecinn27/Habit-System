import { useState, type CSSProperties, type ReactNode } from 'react'
import type { Habit, QuestData } from '@shared/schema'
import {
  cellState,
  dayLabel,
  monthDays,
  monthOf,
  parseDay,
  rateFor,
  requiredOn,
  restDaysLeft,
  weekDays,
  weekdayIndex,
  yearDays,
  type CellState,
  type Rate
} from '@shared/rules'
import { useQuest } from '../store/quest'
import { Button } from '../components/ui'

const VIEWS = ['Today', 'Week', 'Month', 'Year'] as const
type View = (typeof VIEWS)[number]

const XPS = [10, 15, 20, 30] as const
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const REST = '#8fb3c9'

interface Tone {
  color: string
  soft: string
}
const TONES: Tone[] = [
  { color: '#a33c18', soft: '#f3ddd0' },
  { color: '#236571', soft: '#d8ecef' },
  { color: '#6a3d8f', soft: '#eadff2' },
  { color: '#8a5a12', soft: '#f6e7c4' },
  { color: '#2d4f8f', soft: '#dce4f4' }
]

interface Row extends Tone {
  habit: Habit
}

interface ViewProps {
  data: QuestData
  today: string
  rows: Row[]
}

const pct = (r: Rate): string => (r.pct === null ? 'new' : `${r.pct}%`)

const STATE_WORDS: Record<CellState, string> = {
  done: 'done',
  open: 'not done yet',
  missed: 'missed',
  rest: 'rest day',
  off: 'not counted',
  future: 'not yet'
}

function squareStyle(state: CellState, tone: Tone, isToday: boolean): CSSProperties {
  const base: CSSProperties =
    state === 'done'
      ? { background: tone.color }
      : state === 'rest'
        ? { background: REST }
        : state === 'off' || state === 'future'
          ? { border: '1px dashed #c9b48e' }
          : { background: tone.soft }
  return isToday ? { ...base, outline: '2px solid #2a1b14', outlineOffset: -2 } : base
}

function TickButton({ row, today }: { row: Row; today: string }): ReactNode {
  const tick = useQuest((s) => s.tickHabit)
  const done = row.habit.doneDays.includes(today)
  return (
    <button
      type="button"
      onClick={() => tick(row.habit.id)}
      aria-pressed={done}
      aria-label={`Done today: ${row.habit.name}`}
      className="flex size-12 shrink-0 items-center justify-center border-[3px] text-2xl"
      style={{
        borderColor: row.color,
        background: done ? row.color : '#fffaf0',
        color: done ? '#fffaf0' : '#b9a789'
      }}
    >
      ✓
    </button>
  )
}

function Badge({ tone }: { tone: Tone }): ReactNode {
  return (
    <div
      className="flex size-12 shrink-0 items-center justify-center"
      style={{ background: tone.soft, color: tone.color }}
      aria-hidden="true"
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
      >
        <path d="M3 12h4l3 8 4-16 3 8h4" />
      </svg>
    </div>
  )
}

function TodayView({ data, today, rows }: ViewProps): ReactNode {
  const required = requiredOn(data.habits, today)
  const ids = new Set(required.map((h) => h.id))
  const done = required.filter((h) => h.doneDays.includes(today)).length
  const isRest = data.restDays.includes(today)
  const percent = required.length === 0 ? null : Math.round((100 * done) / required.length)

  return (
    <div className="flex max-w-3xl flex-col gap-3">
      <div className="border-2 border-line bg-card p-5">
        <div className="flex items-end justify-between gap-4 font-pixel">
          <span>
            {isRest
              ? 'Rest day'
              : percent === null
                ? 'New habits count from tomorrow'
                : `${done} / ${required.length} done`}
          </span>
          {!isRest && percent !== null && <span className="text-3xl">{percent}%</span>}
        </div>
        {!isRest && percent !== null && (
          <div className="mt-3 h-4 border-2 border-ink bg-card" aria-hidden="true">
            <div className="h-full bg-done" style={{ width: `${percent}%` }} />
          </div>
        )}
      </div>
      <ul className="flex flex-col gap-3">
        {rows.map((row) => {
          const ticked = row.habit.doneDays.includes(today)
          return (
            <li
              key={row.habit.id}
              className="flex items-center gap-4 border-2 border-line bg-card px-5 py-4"
            >
              <TickButton row={row} today={today} />
              <div className="min-w-0 flex-1">
                <p className="text-xl break-words">{row.habit.name}</p>
                <p className="text-muted">
                  {ticked ? 'Done today' : 'Not done yet'}
                  {!ids.has(row.habit.id) && ' · starts tomorrow'}
                </p>
              </div>
              <span className="font-pixel text-xs text-muted">{row.habit.xp} XP</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const WEEK_COLS =
  'grid min-w-[700px] grid-cols-[minmax(180px,1fr)_repeat(7,48px)_72px] items-center gap-2 px-4'

function WeekView({ data, today, rows }: ViewProps): ReactNode {
  const days = weekDays(today)
  return (
    <div className="max-w-4xl overflow-x-auto border-2 border-line bg-card">
      <div className={`${WEEK_COLS} border-b-2 border-line py-3 text-center font-pixel text-xs`}>
        <div className="text-left text-muted">{rows.length} habits</div>
        {days.map((d, i) => (
          <div key={d} className={d === today ? 'font-bold text-primary' : 'text-muted'}>
            <div>{WEEKDAYS[i]}</div>
            <div className="text-base">{parseDay(d).d}</div>
          </div>
        ))}
        <div>Rate</div>
      </div>
      {rows.map((row) => (
        <div key={row.habit.id} className={`${WEEK_COLS} border-b-2 border-missed py-3`}>
          <div className="flex min-w-0 items-center gap-3">
            <Badge tone={row} />
            <span className="text-lg break-words">{row.habit.name}</span>
          </div>
          {days.map((d, i) => {
            if (d === today) return <TickButton key={d} row={row} today={today} />
            const state = cellState(row.habit, data.restDays, d, today)
            return (
              <div
                key={d}
                role="img"
                aria-label={`${WEEKDAYS[i]}: ${STATE_WORDS[state]}`}
                className="size-12"
                style={squareStyle(state, row, false)}
              />
            )
          })}
          <div className="text-center font-pixel">
            {pct(rateFor([row.habit], data.restDays, days, today))}
          </div>
        </div>
      ))}
      <div className={`${WEEK_COLS} py-3 text-center font-pixel text-xs`}>
        <div className="text-left">
          All habits: {pct(rateFor(data.habits, data.restDays, days, today))}
        </div>
        {days.map((d) => {
          const r = rateFor(data.habits, data.restDays, [d], today)
          return <div key={d}>{r.pct === null ? '·' : `${r.pct}%`}</div>
        })}
        <div />
      </div>
    </div>
  )
}

function MonthView({ data, today, rows }: ViewProps): ReactNode {
  const days = monthDays(today)
  return (
    <div className="flex flex-wrap gap-5">
      {rows.map((row) => {
        const rate = rateFor([row.habit], data.restDays, days, today)
        return (
          <section
            key={row.habit.id}
            aria-label={row.habit.name}
            className="flex max-w-md flex-1 basis-80 flex-col gap-3 border-2 bg-card p-5"
            style={{ borderColor: row.color }}
          >
            <div className="flex items-center gap-3">
              <Badge tone={row} />
              <div className="min-w-0 flex-1">
                <h2 className="text-lg break-words">{row.habit.name}</h2>
                <p className="text-muted">
                  {rate.pct === null
                    ? 'Counting starts tomorrow'
                    : `${rate.done} of ${rate.required} days done`}
                </p>
              </div>
              <TickButton row={row} today={today} />
            </div>
            <p className="flex items-baseline gap-2 font-pixel">
              <span className="text-3xl" style={{ color: row.color }}>
                {pct(rate)}
              </span>
              <span className="text-xs text-muted">this month</span>
            </p>
            <div className="grid grid-cols-7 gap-1.5 text-center font-pixel text-xs">
              {WEEKDAYS.map((w) => (
                <div key={w} className="text-muted">
                  {w}
                </div>
              ))}
              {days.map((d, i) => {
                const state = cellState(row.habit, data.restDays, d, today)
                return (
                  <div
                    key={d}
                    role="img"
                    aria-label={`${dayLabel(d)}: ${STATE_WORDS[state]}`}
                    className="flex h-10 items-center justify-center"
                    style={{
                      ...squareStyle(state, row, d === today),
                      color: state === 'done' ? '#fffaf0' : '#2a1b14',
                      gridColumnStart: i === 0 ? weekdayIndex(d) + 1 : undefined
                    }}
                  >
                    {parseDay(d).d}
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/** Share of required habits done that day, from none to all. */
const SHADES = ['#e7dcc4', '#b9d197', '#8fb36a', '#33581a']

function overallStyle(data: QuestData, day: string, today: string): CSSProperties {
  if (day > today) return { border: '1px solid #e0cfa9' }
  if (data.restDays.includes(day)) return { background: REST }
  const r = rateFor(data.habits, data.restDays, [day], today)
  if (r.pct === null) return { border: '1px dashed #c9b48e' }
  const level = r.done === 0 ? 0 : r.done === r.required ? 3 : r.pct < 50 ? 1 : 2
  return { background: SHADES[level] }
}

function Heatmap({
  title,
  color,
  rate,
  days,
  today,
  styleFor
}: {
  title: string
  color: string
  rate: Rate
  days: string[]
  today: string
  styleFor: (day: string) => CSSProperties
}): ReactNode {
  const offset = weekdayIndex(days[0])
  return (
    <section aria-label={title} className="w-fit max-w-full border-2 border-line bg-card px-5 py-4">
      <div className="mb-2 flex items-baseline justify-between gap-4">
        <h2 className="text-lg">{title}</h2>
        <span className="font-pixel text-xl" style={{ color }}>
          {pct(rate)}
        </span>
      </div>
      <div className="overflow-x-auto p-0.5">
        <div className="relative h-4 w-[848px] font-pixel text-[10px] text-muted">
          {MONTHS.map((m, i) => {
            const first = days.findIndex((d) => parseDay(d).m === i + 1)
            return (
              <span
                key={m}
                className="absolute"
                style={{ left: Math.floor((first + offset) / 7) * 16 }}
              >
                {m}
              </span>
            )
          })}
        </div>
        <div
          role="img"
          aria-label={`${title}: ${rate.done} of ${rate.required} done this year`}
          className="grid auto-cols-[13px] grid-flow-col grid-rows-[repeat(7,13px)] gap-[3px]"
        >
          {/* blank squares push 1 January down to its weekday row */}
          {WEEKDAYS.slice(0, offset).map((w) => (
            <div key={w} />
          ))}
          {days.map((d) => (
            <div
              key={d}
              title={dayLabel(d)}
              style={{
                ...styleFor(d),
                outline: d === today ? '2px solid #2a1b14' : undefined
              }}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

function YearView({ data, today, rows }: ViewProps): ReactNode {
  const days = yearDays(today)
  return (
    <div className="flex flex-col gap-4">
      <Heatmap
        title="All habits"
        color="#33581a"
        rate={rateFor(data.habits, data.restDays, days, today)}
        days={days}
        today={today}
        styleFor={(d) => overallStyle(data, d, today)}
      />
      <p className="flex items-center gap-2 text-sm">
        All habits: none
        {SHADES.map((c) => (
          <span key={c} className="size-3" style={{ background: c }} />
        ))}
        all done
      </p>
      {rows.map((row) => (
        <Heatmap
          key={row.habit.id}
          title={row.habit.name}
          color={row.color}
          rate={rateFor([row.habit], data.restDays, days, today)}
          days={days}
          today={today}
          styleFor={(d) => squareStyle(cellState(row.habit, data.restDays, d, today), row, false)}
        />
      ))}
    </div>
  )
}

const SCREENS: Record<View, (p: ViewProps) => ReactNode> = {
  Today: TodayView,
  Week: WeekView,
  Month: MonthView,
  Year: YearView
}

const CAPTIONS: Record<View, string> = {
  Today: 'Percentage: required habits done today.',
  Week: 'Percentage: ticks out of required days so far this week.',
  Month: 'Percentage: ticks out of required days so far this month.',
  Year: 'Percentage: ticks out of required days so far this year.'
}

function AddHabit(): ReactNode {
  const addHabit = useQuest((s) => s.addHabit)
  const [name, setName] = useState('')
  const [xp, setXp] = useState<(typeof XPS)[number]>(20)
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        addHabit({ name, xp })
        setName('')
      }}
    >
      <label className="flex flex-col gap-1 text-sm">
        New habit
        <input
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          className="h-10 w-72 border-2 border-line bg-card px-3"
          placeholder="Code for 30 minutes"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        XP
        <select
          value={xp}
          onChange={(e) => setXp(Number(e.target.value) as (typeof XPS)[number])}
          className="h-10 border-2 border-line bg-card px-2"
        >
          {XPS.map((x) => (
            <option key={x} value={x}>
              {x} XP
            </option>
          ))}
        </select>
      </label>
      <Button variant="primary" type="submit">
        Add habit
      </Button>
    </form>
  )
}

export function Habits(): ReactNode {
  const data = useQuest((s) => s.data)!
  const today = useQuest((s) => s.today)
  const restToday = useQuest((s) => s.restToday)
  const [view, setView] = useState<View>('Today')

  const rows: Row[] = data.habits
    .filter((h) => h.deletedDay === null || today < h.deletedDay)
    .map((habit, i) => ({ habit, ...TONES[i % TONES.length] }))
  const isRest = data.restDays.includes(today)
  const Current = SCREENS[view]

  return (
    <main className="flex flex-1 flex-col gap-5 overflow-auto p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-pixel text-2xl">Habits</h1>
        <div className="flex gap-1.5" role="group" aria-label="Habit view">
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`min-h-10 border-2 border-ink px-5 font-pixel text-sm ${
                view === v ? 'bg-ink text-page' : 'bg-card text-ink'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {view === 'Today' && <AddHabit />}

      {rows.length === 0 ? (
        <p className="text-muted">No habits yet. Add your first one on the Today tab.</p>
      ) : (
        <>
          <Current data={data} today={today} rows={rows} />
          <p className="text-sm text-muted">
            {CAPTIONS[view]}
            {view !== 'Today' && (
              <>
                {' '}
                Solid: done. Light: not done. Dashed: not counted.{' '}
                <span className="inline-block size-3" style={{ background: REST }} /> Rest day.
              </>
            )}
          </p>
        </>
      )}

      {view === 'Today' && (
        <div>
          <Button onClick={restToday}>
            {isRest
              ? 'Undo rest day'
              : `Rest day (${restDaysLeft(data.restDays, monthOf(today))} left this month)`}
          </Button>
        </div>
      )}
    </main>
  )
}
