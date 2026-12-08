import type { QuestData, Skill, XpEvent } from '../schema'
import { formatDay, gameDay, parseDay } from './dates'
import { event, type Change, type Ctx } from './engine'

export type QuestRecord = QuestData['records'][number]
export type RecordType = QuestRecord['type']

export const RECORD_TYPES: Record<RecordType, string> = {
  project: 'Project',
  freelance: 'Freelance',
  course: 'Course',
  video: 'Video'
}

export const RECORD_TITLE_MAX = 200
export const RECORD_XP_MIN = 10
export const RECORD_XP_MAX = 500

/** What the add and edit forms hold. Text exactly as typed. */
export interface RecordDraft {
  title: string
  type: RecordType
  skillId: string | null
  /** `YYYY-MM`, required. */
  month: string
  /** Day of the month, or empty for a month only date. */
  day: string
  learned: string
  built: string
  value: string
  link: string
  /** Quest records only. */
  xp: string
}

export function draftFrom(r: QuestRecord): RecordDraft {
  return {
    title: r.title,
    type: r.type,
    skillId: r.skillId,
    month: r.date.slice(0, 7),
    day: r.datePrecision === 'day' ? String(parseDay(r.date).d) : '',
    learned: r.learned,
    built: r.built ?? '',
    value: r.value ?? '',
    link: r.link ?? '',
    xp: String(r.xp)
  }
}

const daysInMonth = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate()

/** Why a draft can't be saved, or null when it can. */
export function recordError(draft: RecordDraft, source: QuestRecord['source']): string | null {
  const title = draft.title.trim()
  if (!title) return 'Give it a title.'
  if (title.length > RECORD_TITLE_MAX) return `Keep the title under ${RECORD_TITLE_MAX} characters.`
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(draft.month)) return 'Pick the month and year.'
  if (draft.day.trim()) {
    const { y, m } = parseDay(`${draft.month}-01`)
    const d = Number(draft.day)
    if (!Number.isInteger(d) || d < 1 || d > daysInMonth(y, m)) return 'That month has no such day.'
  }
  if (!draft.learned.trim()) return 'Write what you learned or did.'
  const link = draft.link.trim()
  if (link && !/^https?:\/\/\S+$/i.test(link))
    return 'The link must start with http:// or https://.'
  if (source === 'quest') {
    const xp = Number(draft.xp)
    if (!Number.isInteger(xp) || xp < RECORD_XP_MIN || xp > RECORD_XP_MAX)
      return `XP must be a whole number from ${RECORD_XP_MIN} to ${RECORD_XP_MAX}.`
  }
  return null
}

function fields(
  draft: RecordDraft
): Pick<
  QuestRecord,
  'title' | 'type' | 'skillId' | 'date' | 'datePrecision' | 'learned' | 'built' | 'value' | 'link'
> {
  const day = draft.day.trim()
  const { y, m } = parseDay(`${draft.month}-01`)
  return {
    title: draft.title.trim(),
    type: draft.type,
    skillId: draft.skillId,
    date: day ? formatDay(y, m, Number(day)) : draft.month,
    datePrecision: day ? 'day' : 'month',
    learned: draft.learned.trim(),
    built: draft.built.trim() || null,
    value: draft.value.trim() || null,
    link: draft.link.trim() || null
  }
}

/** Past work added by hand: starred, worth no XP. Check `recordError` first. */
export function addRecord(data: QuestData, draft: RecordDraft, ctx: Ctx): QuestData {
  const now = ctx.stamp()
  const record: QuestRecord = {
    id: ctx.id(),
    source: 'manual',
    questId: null,
    ...fields(draft),
    starred: true,
    xp: 0,
    createdAt: now,
    updatedAt: now
  }
  return { ...data, records: [...data.records, record] }
}

function correction(
  ctx: Ctx,
  today: string,
  record: QuestRecord,
  amount: number,
  skillId: string | null
): XpEvent {
  return event(ctx, {
    day: today,
    amount,
    kind: 'correction',
    skillId,
    refType: 'record',
    refId: record.id,
    note: record.title
  })
}

const unchanged = (data: QuestData): Change => ({ data, added: [], removed: [] })

/** Change any field. A quest record's XP or skill change is applied as corrections. */
export function editRecord(
  data: QuestData,
  today: string,
  id: string,
  draft: RecordDraft,
  ctx: Ctx
): Change {
  const old = data.records.find((r) => r.id === id)
  if (!old) return unchanged(data)
  const next: QuestRecord = {
    ...old,
    ...fields(draft),
    xp: old.source === 'quest' ? Number(draft.xp) : 0,
    updatedAt: ctx.stamp()
  }
  const added: XpEvent[] = []
  if (old.source === 'quest') {
    if (next.skillId !== old.skillId) {
      // the new amount goes in first, so the floor at 0 can never hand out extra XP
      added.push(correction(ctx, today, next, next.xp, next.skillId))
      added.push(correction(ctx, today, next, -old.xp, old.skillId))
    } else if (next.xp !== old.xp) {
      added.push(correction(ctx, today, next, next.xp - old.xp, next.skillId))
    }
  }
  return {
    data: {
      ...data,
      records: data.records.map((r) => (r.id === id ? next : r)),
      xpEvents: [...data.xpEvents, ...added]
    },
    added,
    removed: []
  }
}

/** Remove a record. A quest record gives its XP back and takes its Done card with it. */
export function deleteRecord(data: QuestData, today: string, id: string, ctx: Ctx): Change {
  const record = data.records.find((r) => r.id === id)
  if (!record) return unchanged(data)
  const quest = record.source === 'quest'
  const added =
    quest && record.xp !== 0 ? [correction(ctx, today, record, -record.xp, record.skillId)] : []
  return {
    data: {
      ...data,
      records: data.records.filter((r) => r.id !== id),
      quests: quest
        ? data.quests.filter((q) => q.id !== record.questId && q.recordId !== id)
        : data.quests,
      xpEvents: [...data.xpEvents, ...added]
    },
    added,
    removed: []
  }
}

export function toggleStar(data: QuestData, id: string, ctx: Ctx): QuestData {
  return {
    ...data,
    records: data.records.map((r) =>
      r.id === id ? { ...r, starred: !r.starred, updatedAt: ctx.stamp() } : r
    )
  }
}

// ---- reading ----

const sortKey = (r: QuestRecord): string => (r.datePrecision === 'month' ? `${r.date}-01` : r.date)

/** Newest first; a month only date counts as the 1st. Same day: the later entry first. */
export function sortRecords(records: readonly QuestRecord[]): QuestRecord[] {
  return [...records].sort(
    (a, b) => sortKey(b).localeCompare(sortKey(a)) || b.createdAt.localeCompare(a.createdAt)
  )
}

export interface RecordStats {
  all: number
  projects: number
  learning: number
  starred: number
}

export function recordStats(records: readonly QuestRecord[]): RecordStats {
  const count = (test: (r: QuestRecord) => boolean): number => records.filter(test).length
  return {
    all: records.length,
    projects: count((r) => r.type === 'project' || r.type === 'freelance'),
    learning: count((r) => r.type === 'video' || r.type === 'course'),
    starred: count((r) => r.starred)
  }
}

export interface RecordFilter {
  query: string
  type: RecordType | 'all'
  /** A skill id, or `all`. */
  skillId: string
}

export function filterRecords(
  records: readonly QuestRecord[],
  { query, type, skillId }: RecordFilter
): QuestRecord[] {
  const q = query.trim().toLowerCase()
  return records.filter(
    (r) =>
      (type === 'all' || r.type === type) &&
      (skillId === 'all' || r.skillId === skillId) &&
      (!q || [r.title, r.learned, r.built, r.value].some((t) => t?.toLowerCase().includes(q)))
  )
}

/** Every skill any record uses, archived ones included. */
export function skillsInRecords(
  records: readonly QuestRecord[],
  skills: readonly Skill[]
): Skill[] {
  const used = new Set(records.map((r) => r.skillId))
  return skills.filter((s) => used.has(s.id))
}

export function skillName(skills: readonly Skill[], id: string | null): string | null {
  return skills.find((s) => s.id === id)?.name ?? null
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "Dec 5, 2026", or "Oct 2026" for a month only date. */
export function recordDateLabel(r: Pick<QuestRecord, 'date' | 'datePrecision'>): string {
  const [y, m, d] = r.date.split('-').map(Number)
  const month = MONTHS[m - 1] ?? ''
  return r.datePrecision === 'day' ? `${month} ${d}, ${y}` : `${month} ${y}`
}

/** The local calendar date of a timestamp. */
export function localDate(stamp: string): string {
  return gameDay(new Date(stamp), 0)
}
