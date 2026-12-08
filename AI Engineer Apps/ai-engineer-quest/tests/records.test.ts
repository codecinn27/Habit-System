import { describe, expect, it } from 'vitest'
import type { QuestData, XpEvent } from '../src/shared/schema'
import {
  addRecord,
  deleteRecord,
  draftFrom,
  editRecord,
  emptyData,
  filterRecords,
  progressFor,
  recordDateLabel,
  recordError,
  recordStats,
  skillsInRecords,
  skillXp,
  sortRecords,
  toggleStar,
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

describe('record form limits (AC-4, AC-5)', () => {
  it.each([
    ['10', true],
    ['500', true],
    ['9', false],
    ['501', false],
    ['10.5', false],
    ['', false]
  ])('quest XP "%s" accepted: %s', (xp, accepted) => {
    expect(recordError(draft({ xp }), 'quest') === null).toBe(accepted)
  })

  it('ignores the XP box on a manual record', () => {
    expect(recordError(draft({ xp: '9999' }), 'manual')).toBeNull()
  })

  it('allows a 200 character title and refuses 201', () => {
    expect(recordError(draft({ title: 'a'.repeat(200) }), 'manual')).toBeNull()
    expect(recordError(draft({ title: 'a'.repeat(201) }), 'manual')).not.toBeNull()
  })

  it('knows which Februaries have a 29th', () => {
    expect(recordError(draft({ month: '2028-02', day: '29' }), 'manual')).toBeNull()
    expect(recordError(draft({ month: '2026-02', day: '29' }), 'manual')).not.toBeNull()
  })

  it.each(['0', '-1', '1.5', 'x'])('refuses day "%s"', (day) => {
    expect(recordError(draft({ day }), 'manual')).not.toBeNull()
  })

  it.each([
    ['http://example.com', true],
    ['HTTPS://example.com/a?b=1', true],
    ['', true],
    ['javascript:alert(1)', false],
    ['file:///c:/secrets', false],
    ['example.com', false],
    ['https://a b', false]
  ])('link "%s" accepted: %s', (link, accepted) => {
    expect(recordError(draft({ link }), 'manual') === null).toBe(accepted)
  })

  it('trims what was typed and keeps empty answers as null', () => {
    const added = addRecord(
      emptyData('2026-12-06'),
      draft({ title: '  Bot  ', day: '5', built: '   ', link: ' https://x.io ' }),
      ctx
    ).records[0]
    expect(added).toMatchObject({
      title: 'Bot',
      date: '2026-10-05',
      datePrecision: 'day',
      built: null,
      link: 'https://x.io'
    })
  })
})

describe('editing and deleting (AC-5, AC-6)', () => {
  it('keeps the sum of a record events equal to its XP through several edits', () => {
    let data = withQuest()
    for (const patch of [{ xp: '100' }, { skillId: 'rag', xp: '300' }, { xp: '10' }]) {
      const current = data.records[0]
      data = editRecord(data, TODAY, 'q-record', { ...draftFrom(current), ...patch }, ctx).data
    }
    expect(totalXp(data.xpEvents)).toBe(10)
    expect(skillXp(data.xpEvents, 'rag')).toBe(10)
    expect(skillXp(data.xpEvents, 'n8n')).toBe(0)
    expect(totalXp(deleteRecord(data, TODAY, 'q-record', ctx).data.xpEvents)).toBe(0)
  })

  it('can lower your level', () => {
    const r = editRecord(withQuest(), TODAY, 'q-record', { ...draftFrom(quest()), xp: '50' }, ctx)
    expect(progressFor(withQuest().xpEvents).level).toBe(2)
    expect(progressFor(r.data.xpEvents).level).toBe(1)
  })

  it('adds no correction when only the words change', () => {
    const edit = { ...draftFrom(quest()), title: 'New name' }
    const r = editRecord(withQuest(), TODAY, 'q-record', edit, ctx)
    expect(r.added).toEqual([])
    expect(r.data.records[0].title).toBe('New name')
  })

  it('never gives a manual record XP, and deleting it leaves the board alone', () => {
    const data = addRecord(withQuest(), draft(), ctx)
    const manual = data.records[1]
    const edited = editRecord(
      data,
      TODAY,
      manual.id,
      { ...draftFrom(manual), xp: '400', skillId: 'n8n' },
      ctx
    )
    expect(edited.data.records[1].xp).toBe(0)
    expect(edited.added).toEqual([])
    const gone = deleteRecord(edited.data, TODAY, manual.id, ctx)
    expect(gone.added).toEqual([])
    expect(gone.data.quests).toHaveLength(1)
  })

  it('changes nothing for a record that is not there', () => {
    const data = withQuest()
    expect(editRecord(data, TODAY, 'nope', draft(), ctx).data).toBe(data)
    expect(deleteRecord(data, TODAY, 'nope', ctx).data).toBe(data)
  })

  it('does not change the data it was given', () => {
    const data = withQuest()
    const before = structuredClone(data)
    editRecord(data, TODAY, 'q-record', { ...draftFrom(quest()), xp: '10' }, ctx)
    deleteRecord(data, TODAY, 'q-record', ctx)
    toggleStar(data, 'q-record', ctx)
    expect(data).toEqual(before)
  })

  it('toggles the star on and off and stamps the change', () => {
    const on = toggleStar(withQuest(), 'q-record', ctx)
    expect(on.records[0].starred).toBe(true)
    expect(on.records[0].updatedAt > quest().updatedAt).toBe(true)
    expect(toggleStar(on, 'q-record', ctx).records[0].starred).toBe(false)
  })
})

describe('searching and labels (AC-1, AC-2, AC-3)', () => {
  const records = [
    quest({ id: 't', title: 'Zebra', type: 'video', skillId: 'rag' }),
    quest({ id: 'l', learned: 'Narwhal', type: 'course' }),
    quest({ id: 'b', built: 'Quokka', type: 'freelance' }),
    quest({ id: 'v', value: 'Axolotl', skillId: null })
  ]
  const ids = (
    query: string,
    type: QuestRecord['type'] | 'all' = 'all',
    skillId = 'all'
  ): string[] => filterRecords(records, { query, type, skillId }).map((r) => r.id)

  it.each([
    ['zebra', 't'],
    ['NARWHAL', 'l'],
    [' quokka ', 'b'],
    ['axoLOTL', 'v']
  ])('finds "%s" in title, learned, built or value', (query, id) => {
    expect(ids(query)).toEqual([id])
  })

  it('combines the search, the type and the skill', () => {
    expect(ids('', 'video')).toEqual(['t'])
    expect(ids('', 'all', 'rag')).toEqual(['t'])
    expect(ids('zebra', 'course')).toEqual([])
  })

  it('counts freelance as a project and courses with videos', () => {
    expect(recordStats(records)).toEqual({ all: 4, projects: 2, learning: 2, starred: 0 })
    expect(recordStats([])).toEqual({ all: 0, projects: 0, learning: 0, starred: 0 })
  })

  it('offers every skill a record uses, archived ones included', () => {
    const skills = [
      ...withQuest().skills,
      { id: 'unused', name: 'Latin', archived: false, createdAt: 'x' }
    ]
    expect(skillsInRecords(records, skills).map((s) => s.id)).toEqual(['n8n', 'rag'])
  })

  it('labels day and month dates', () => {
    expect(recordDateLabel({ date: '2026-12-05', datePrecision: 'day' })).toBe('Dec 5, 2026')
    expect(recordDateLabel({ date: '2026-10', datePrecision: 'month' })).toBe('Oct 2026')
  })

  it('puts the later entry first on the same day', () => {
    const same = [
      quest({ id: 'early', createdAt: '2026-12-05T08:00:00.000Z' }),
      quest({ id: 'late', createdAt: '2026-12-05T09:00:00.000Z' })
    ]
    expect(sortRecords(same).map((r) => r.id)).toEqual(['late', 'early'])
  })
})

describe('Records.md and the prompt in full (AC-7, AC-8)', () => {
  const skills = withQuest().skills

  it('has no Updated line when there are no records', () => {
    const md = renderRecordsMd([], skills)
    expect(md).toContain('\n\n0 records · 0 starred for the resume\n')
    expect(md).not.toContain('Updated')
  })

  it('takes Updated from the newest change, not the newest date', () => {
    const md = renderRecordsMd(
      [
        quest({ id: 'a', date: '2026-12-05', updatedAt: '2026-12-01T12:00:00' }),
        quest({ id: 'b', date: '2026-01-01', updatedAt: '2026-12-08T12:00:00' })
      ],
      skills
    )
    expect(md).toContain('Updated 2026-12-08 · 2 records')
  })

  it('keeps a multi line answer inside its item', () => {
    const record = quest({ starred: true, learned: 'one\r\n## two' })
    expect(renderRecordsMd([record], skills)).toContain('- Learned: one\n  ## two')
    expect(renderResumePrompt([record], skills, 'x', 'case')).toContain(
      '   Learned: one\n   ## two'
    )
  })

  it('matches the template exactly, newest first', () => {
    const prompt = renderResumePrompt(
      [
        quest({
          id: 'old',
          title: 'Course',
          type: 'course',
          date: '2026-10',
          datePrecision: 'month',
          skillId: null,
          built: null,
          link: null,
          starred: true
        }),
        quest({ starred: true, value: 'Saves hours' })
      ],
      skills,
      'AI Engineer',
      'bullets'
    )
    expect(prompt).toBe(
      [
        'Target role: AI Engineer',
        'Write: 3 resume bullets',
        '',
        'My records:',
        '1. Lead qualifier (Project, n8n automation, Dec 5, 2026)',
        '   Learned: Webhooks',
        '   Built: A workflow',
        '   Value: Saves hours',
        '   Link: https://example.com',
        '2. Course (Course, general, Oct 2026)',
        '   Learned: Webhooks',
        '   Built: Not recorded',
        '   Value: Not recorded',
        '',
        'Claude: write 3 resume bullets for the target role from these records. Lead with the business result, then the tools. Do not invent numbers.'
      ].join('\n')
    )
  })

  it.each([
    ['cover', 'a short cover letter (about 150 words)'],
    ['linkedin', 'a LinkedIn About section (about 120 words)']
  ] as const)('asks for the %s output', (output, ask) => {
    expect(renderResumePrompt([], skills, 'x', output)).toContain(`Write: ${ask}`)
  })

  it('falls back to the default role when the box is blank', () => {
    expect(renderResumePrompt([], skills, '   ', 'case')).toContain(
      'Target role: AI Engineer at an SME'
    )
  })
})
