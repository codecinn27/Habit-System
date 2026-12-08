import { useState, type ReactNode } from 'react'
import {
  filterRecords,
  RECORD_TYPES,
  recordDateLabel,
  recordStats,
  skillName,
  skillsInRecords,
  sortRecords,
  type QuestRecord,
  type RecordDraft,
  type RecordFilter,
  type RecordType
} from '@shared/rules'
import { useQuest } from '../store/quest'
import { RecordFields } from '../components/RecordFields'
import { Button } from '../components/ui'
import { ipcError } from '../components/ipcError'
import { ResumeBuilder } from './ResumeBuilder'

const TYPE_CHIPS: { id: RecordType | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'project', label: 'Projects' },
  { id: 'video', label: 'Videos' },
  { id: 'course', label: 'Courses' },
  { id: 'freelance', label: 'Freelance' }
]

const TYPE_ICONS: Record<RecordType, { path: string; color: string }> = {
  video: { path: 'M3 5h18v14H3z M10 9l5 3-5 3z', color: 'text-primary' },
  project: { path: 'M8 7l-5 5 5 5 M16 7l5 5-5 5', color: 'text-teal' },
  course: { path: 'M2 9l10-5 10 5-10 5z M6 11v6l6 3 6-3v-6', color: 'text-muted' },
  freelance: { path: 'M3 8h18v12H3z M9 8V4h6v4', color: 'text-gold-ink' }
}

function Icon({ path, className = '' }: { path: string; className?: string }): ReactNode {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}

function Stat({ label, value, note }: { label: string; value: number; note: string }): ReactNode {
  return (
    <div className="flex flex-col border-2 border-line bg-panel px-4 py-3">
      <span className="font-pixel text-xs text-muted">{label}</span>
      <span className="font-pixel text-3xl">{value}</span>
      <span className="text-sm text-muted">{note}</span>
    </div>
  )
}

function Line({ label, text }: { label: string; text: string | null }): ReactNode {
  return (
    <p className="break-words whitespace-pre-wrap">
      <span className="text-muted">{label} · </span>
      {text || 'Not recorded'}
    </p>
  )
}

function RecordCard({ record }: { record: QuestRecord }): ReactNode {
  const skills = useQuest((s) => s.data!.skills)
  const toggleStar = useQuest((s) => s.toggleStar)
  const setDialog = useQuest((s) => s.setRecordDialog)
  const toast = useQuest((s) => s.toast)
  const skill = skillName(skills, record.skillId)
  const icon = TYPE_ICONS[record.type]
  const link = record.link

  return (
    <li className="flex flex-col gap-1 border-2 border-ink bg-card px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="bg-ink px-1.5 py-0.5 font-pixel text-xs text-panel">
          {recordDateLabel(record)}
        </span>
        <span className="flex items-center gap-1.5 text-sm text-muted">
          <Icon path={icon.path} className={icon.color} />
          {RECORD_TYPES[record.type]}
        </span>
        {skill && (
          <span className="border-2 border-teal bg-teal-soft px-1.5 text-sm text-teal-ink">
            {skill}
          </span>
        )}
        <button
          type="button"
          onClick={() => toggleStar(record.id)}
          aria-pressed={record.starred}
          className={`ml-auto flex min-h-10 items-center gap-1.5 border-2 border-ink px-3 text-sm ${
            record.starred ? 'bg-gold' : 'bg-card'
          }`}
        >
          <span aria-hidden="true">{record.starred ? '★' : '☆'}</span>
          {record.starred ? 'In resume' : 'Use in resume'}
        </button>
      </div>
      <h3 className="text-lg font-semibold break-words">{record.title}</h3>
      <Line label="Learned" text={record.learned} />
      <Line label="Built" text={record.built} />
      <Line label="Value" text={record.value} />
      <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
        {link && (
          <button
            type="button"
            onClick={() => void window.quest.openExternal(link).catch((e) => toast(ipcError(e)))}
            className="mr-auto min-h-10 min-w-0 text-left break-all text-teal-ink underline"
          >
            {link}
          </button>
        )}
        <Button
          id={`edit-record-${record.id}`}
          aria-label={`Edit ${record.title}`}
          onClick={() => setDialog({ kind: 'edit', id: record.id })}
        >
          Edit
        </Button>
        <Button
          id={`delete-record-${record.id}`}
          aria-label={`Delete ${record.title}`}
          onClick={() => setDialog({ kind: 'delete', id: record.id })}
        >
          Delete
        </Button>
      </div>
    </li>
  )
}

const emptyDraft = (today: string): RecordDraft => ({
  title: '',
  type: 'project',
  skillId: null,
  month: today.slice(0, 7),
  day: '',
  learned: '',
  built: '',
  value: '',
  link: '',
  xp: ''
})

function AddRecord({ onClose }: { onClose: () => void }): ReactNode {
  const addRecord = useQuest((s) => s.addRecord)
  const today = useQuest((s) => s.today)
  const [draft, setDraft] = useState(() => emptyDraft(today))
  const [error, setError] = useState<string | null>(null)

  return (
    <form
      noValidate
      aria-labelledby="add-record-title"
      className="flex flex-col gap-3 border-2 border-ink bg-panel p-4"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose()
      }}
      onSubmit={(e) => {
        e.preventDefault()
        const problem = addRecord(draft)
        if (problem) setError(problem)
        else onClose()
      }}
    >
      <h2 id="add-record-title" className="font-pixel text-sm">
        Add something you have done
      </h2>
      <RecordFields
        draft={draft}
        onChange={(next) => {
          setDraft(next)
          setError(null)
        }}
      />
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <p className="mr-auto text-sm text-muted">Starred for your resume. Gives no XP.</p>
        <Button type="button" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          Save record
        </Button>
      </div>
    </form>
  )
}

export function Records(): ReactNode {
  const records = useQuest((s) => s.data!.records)
  const skills = useQuest((s) => s.data!.skills)
  const [filter, setFilter] = useState<RecordFilter>({ query: '', type: 'all', skillId: 'all' })
  const [adding, setAdding] = useState(false)

  const stats = recordStats(records)
  const used = skillsInRecords(records, skills)
  // the picked skill can disappear when its last record is edited or deleted
  const skillId = used.some((s) => s.id === filter.skillId) ? filter.skillId : 'all'
  const shown = sortRecords(filterRecords(records, { ...filter, skillId }))

  const closeAdd = (): void => {
    setAdding(false)
    requestAnimationFrame(() => document.getElementById('add-record')?.focus())
  }

  return (
    <main className="flex-1 overflow-auto p-8">
      <h1 className="font-pixel text-2xl">Records</h1>
      <p className="text-muted">
        Everything you learned and built. Star the best ones for your resume.
      </p>

      <div className="my-5 grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
        <Stat label="RECORDS" value={stats.all} note="saved so far" />
        <Stat label="PROJECTS" value={stats.projects} note="including freelance work" />
        <Stat label="VIDEOS AND COURSES" value={stats.learning} note="learned and summarised" />
        <Stat label="IN RESUME" value={stats.starred} note="starred records" />
      </div>

      <div className="flex flex-wrap items-start gap-5">
        <section
          aria-label="All records"
          className="flex min-w-0 flex-[999_1_460px] flex-col gap-3"
        >
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-[2_1_220px] flex-col gap-1 text-sm text-muted">
              Search
              <input
                id="record-search"
                value={filter.query}
                onChange={(e) => setFilter({ ...filter, query: e.target.value })}
                placeholder="Titles, tools, results..."
                className="h-11 border-2 border-ink bg-card px-2.5 text-base text-ink"
              />
            </label>
            <label className="flex flex-[1_1_170px] flex-col gap-1 text-sm text-muted">
              Skill
              <select
                value={skillId}
                onChange={(e) => setFilter({ ...filter, skillId: e.target.value })}
                className="h-11 w-full min-w-0 border-2 border-ink bg-card px-2 text-base text-ink"
              >
                <option value="all">All skills</option>
                {used.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.archived ? `${s.name} (archived)` : s.name}
                  </option>
                ))}
              </select>
            </label>
            {!adding && (
              <Button
                id="add-record"
                variant="primary"
                className="h-11"
                onClick={() => setAdding(true)}
              >
                + Add past record
              </Button>
            )}
          </div>

          <div role="group" aria-label="Record type" className="flex flex-wrap gap-1.5">
            {TYPE_CHIPS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={filter.type === t.id}
                onClick={() => setFilter({ ...filter, type: t.id })}
                className={`min-h-10 border-2 border-ink px-3 text-sm ${
                  filter.type === t.id ? 'bg-ink text-page' : 'bg-card text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {adding && <AddRecord onClose={closeAdd} />}

          <p className="text-sm text-muted" role="status">
            Showing {shown.length} of {records.length}
          </p>
          <ol className="flex flex-col gap-3">
            {shown.map((r) => (
              <RecordCard key={r.id} record={r} />
            ))}
          </ol>
          {records.length === 0 ? (
            <div className="border-2 border-dashed border-line p-6 text-center text-muted">
              <p className="font-pixel text-sm text-ink">No records yet</p>
              <p>Finish a quest, or add work you have already done with “Add past record”.</p>
            </div>
          ) : (
            shown.length === 0 && (
              <p className="text-muted">
                No records match. Clear the search or pick another filter.
              </p>
            )
          )}
        </section>

        <ResumeBuilder />
      </div>
    </main>
  )
}
