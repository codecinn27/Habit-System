import { describe, expect, it } from 'vitest'
import type { QuestData, XpEvent } from '../src/shared/schema'
import {
  addRecord,
  deleteRecord,
  draftFrom,
  editRecord,
  emptyData,
  filterRecords,
  recordError,
  recordStats,
  skillXp,
  sortRecords,
  totalXp,
  type Ctx,
  type QuestRecord,
  type RecordDraft
} from '../src/shared/rules'
import { renderRecordsMd } from '../src/shared/markdown/records'
import { renderResumePrompt } from '../src/shared/markdown/resume'

let n = 0
const ctx: Ctx = {
  id: () => `id${++n}`,
  stamp: () => new Date(Date.UTC(2026, 11, 7, 12, 0, 0, ++n)).toISOString()
}
const TODAY = '2026-12-07'

const draft = (patch: Partial<RecordDraft> = {}): RecordDraft => ({
  title: 'FAQ bot',
  type: 'freelance',
  skillId: null,
  month: '2026-10',
  day: '',
  learned: 'Retrieval',
  built: '',
  value: '',
  link: '',
  xp: '',
  ...patch
})

const quest = (patch: Partial<QuestRecord> = {}): QuestRecord => ({
  id: 'q-record',
  source: 'quest',
  questId: 'quest1',
  type: 'project',
  title: 'Lead qualifier',
  date: '2026-12-05',
  datePrecision: 'day',
  skillId: 'n8n',
  learned: 'Webhooks',
  built: 'A workflow',
  value: null,
  link: 'https://example.com',
  starred: false,
  xp: 150,
  createdAt: '2026-12-05T10:00:00.000Z',
  updatedAt: '2026-12-05T10:00:00.000Z',
  ...patch
})

const earned: XpEvent = {
  id: 'e1',
  day: '2026-12-05',
  amount: 150,
  kind: 'quest',
  skillId: 'n8n',
  refType: 'quest',
  refId: 'quest1',
  note: 'Lead qualifier',
  createdAt: '2026-12-05T10:00:00.000Z'
}

function withQuest(): QuestData {
  return {
    ...emptyData('2026-12-06'),
    skills: [
      { id: 'n8n', name: 'n8n automation', archived: false, createdAt: 'x' },
      { id: 'rag', name: 'RAG', archived: true, createdAt: 'x' }
    ],
    quests: [
      {
        id: 'quest1',
        kind: 'project',
        title: 'Lead qualifier',
        url: null,
        skillId: 'n8n',
        xp: 150,
        column: 'done',
        order: 0,
        createdAt: 'x',
        startedAt: null,
        completedAt: 'x',
        recordId: 'q-record',
        hidden: false
      }
    ],
    records: [quest()],
    xpEvents: [earned]
  }
}

describe('record actions', () => {
  it('adds past work starred, with no XP', () => {
    const next = addRecord(emptyData('2026-12-06'), draft(), ctx)
    expect(next.records[0]).toMatchObject({
      source: 'manual',
      date: '2026-10',
      datePrecision: 'month',
      starred: true,
      xp: 0,
      built: null
    })
    expect(next.xpEvents).toEqual([])
  })

  it('refuses a bad draft', () => {
    expect(recordError(draft({ title: ' ' }), 'manual')).not.toBeNull()
    expect(recordError(draft({ learned: '' }), 'manual')).not.toBeNull()
    expect(recordError(draft({ month: '' }), 'manual')).not.toBeNull()
    expect(recordError(draft({ day: '31', month: '2026-11' }), 'manual')).not.toBeNull()
    expect(recordError(draft({ link: 'ftp://x' }), 'manual')).not.toBeNull()
    expect(recordError(draft({ xp: '501' }), 'quest')).not.toBeNull()
    expect(recordError(draft(), 'manual')).toBeNull()
  })

  it('applies an XP change as one correction', () => {
    const r = editRecord(withQuest(), TODAY, 'q-record', { ...draftFrom(quest()), xp: '100' }, ctx)
    expect(r.added).toMatchObject([{ amount: -50, kind: 'correction', skillId: 'n8n' }])
    expect(totalXp(r.data.xpEvents)).toBe(100)
  })

  it('moves XP to the new skill', () => {
    const edit = { ...draftFrom(quest()), skillId: 'rag' }
    const r = editRecord(withQuest(), TODAY, 'q-record', edit, ctx)
    expect(r.added).toHaveLength(2)
    expect(totalXp(r.data.xpEvents)).toBe(150)
    expect(skillXp(r.data.xpEvents, 'n8n')).toBe(0)
    expect(skillXp(r.data.xpEvents, 'rag')).toBe(150)
  })

  it('moving a skill never creates XP when the total is below the record', () => {
    const data = withQuest()
    data.xpEvents.push({ ...earned, id: 'p', amount: -50, kind: 'penalty', skillId: null })
    const edit = { ...draftFrom(quest()), skillId: 'rag' }
    const r = editRecord(data, TODAY, 'q-record', edit, ctx)
    expect(totalXp(r.data.xpEvents)).toBe(100)
  })

  it('deleting a quest record takes its XP and Done card', () => {
    const r = deleteRecord(withQuest(), TODAY, 'q-record', ctx)
    expect(r.data.records).toEqual([])
    expect(r.data.quests).toEqual([])
    expect(totalXp(r.data.xpEvents)).toBe(0)
  })
})

describe('record lists', () => {
  const records = [
    quest({ id: 'a', date: '2026-10', datePrecision: 'month', type: 'course' }),
    quest({ id: 'b', date: '2026-10-02', starred: true }),
    quest({ id: 'c', date: '2026-09-30', type: 'freelance', title: 'Invoices' })
  ]

  it('sorts a month only date as the 1st', () => {
    expect(sortRecords(records).map((r) => r.id)).toEqual(['b', 'a', 'c'])
  })

  it('counts and filters', () => {
    expect(recordStats(records)).toEqual({ all: 3, projects: 2, learning: 1, starred: 1 })
    const found = filterRecords(records, { query: 'INVOI', type: 'all', skillId: 'all' })
    expect(found.map((r) => r.id)).toEqual(['c'])
  })
})

describe('writers', () => {
  const skills = withQuest().skills

  it('renders Records.md', () => {
    const md = renderRecordsMd([quest({ starred: true, updatedAt: '2026-12-06T12:00:00' })], skills)
    expect(md).toContain('Updated 2026-12-06 · 1 record · 1 starred for the resume')
    expect(md).toContain('## 2026-12-05 · Lead qualifier ★')
    expect(md).toContain('- Type: Project · Skill: n8n automation · XP: 150')
    expect(md).toContain('- Value: Not recorded')
    expect(md).toContain('- Link: https://example.com')
  })

  it('builds the resume prompt from starred records only', () => {
    const prompt = renderResumePrompt(
      [quest({ starred: true }), quest({ id: 'no', title: 'Hidden' })],
      skills,
      'AI Engineer',
      'case'
    )
    expect(prompt).toContain('Target role: AI Engineer')
    expect(prompt).toContain('1. Lead qualifier (Project, n8n automation, Dec 5, 2026)')
    expect(prompt).toContain('write a one page portfolio case study of my strongest project')
    expect(prompt).not.toContain('Hidden')
  })
})
