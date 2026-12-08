import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync
} from 'fs'
import { tmpdir } from 'os'
import { basename, join } from 'path'
import { DataStore } from '../../src/main/store'
import { emptyData } from '../../src/shared/rules'

vi.mock('electron-log/main', () => ({ default: { error: vi.fn() } }))

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'quest-records-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const md = (): string => readFileSync(join(dir, 'Records.md'), 'utf8')
const backups = (): string[] => {
  try {
    return readdirSync(join(dir, '.backup'))
  } catch {
    return []
  }
}

describe('Records.md', () => {
  it('is written on save, and a hand edit is copied aside before it is replaced', async () => {
    const store = new DataStore(dir)
    const data = emptyData('2026-12-06')
    await store.save(data)
    expect(md()).toContain('# Records')

    writeFileSync(join(dir, 'Records.md'), 'my own notes', 'utf8')
    await store.save(data)
    expect(md()).toContain('# Records')
    expect(backups()).toHaveLength(1)
    expect(backups()[0]).toMatch(/^Records\.edited-\d{8}-\d{4}\.md$/)
    expect(readFileSync(join(dir, '.backup', backups()[0]), 'utf8')).toBe('my own notes')
  })

  it('does not count new line endings as an edit, across a restart', async () => {
    const first = new DataStore(dir)
    await first.save(emptyData('2026-12-06'))
    writeFileSync(join(dir, 'Records.md'), md().replaceAll('\n', '  \r\n'), 'utf8')

    const second = new DataStore(dir)
    const loaded = await second.load()
    if (loaded.status !== 'ok') throw new Error('load failed')
    await second.save(loaded.data)
    expect(backups()).toEqual([])
  })

  it('saves a resume prompt without replacing an earlier one', async () => {
    const store = new DataStore(dir)
    const a = await store.saveResumePrompt('one')
    const b = await store.saveResumePrompt('two')
    expect(a.path).not.toBe(b.path)
    expect(readFileSync(a.path, 'utf8')).toBe('one')
    expect(readdirSync(join(dir, 'Resume prompts'))).toHaveLength(2)
  })
})

describe('Records.md stays in step (AC-7)', () => {
  const record = {
    id: 'r1',
    source: 'manual' as const,
    questId: null,
    type: 'project' as const,
    title: 'FAQ bot',
    date: '2026-10',
    datePrecision: 'month' as const,
    skillId: 's1',
    learned: 'Retrieval',
    built: null,
    value: null,
    link: null,
    starred: true,
    xp: 0,
    createdAt: '2026-12-05T10:00:00.000Z',
    updatedAt: '2026-12-05T10:00:00.000Z'
  }
  const withRecord = (skill = 'RAG'): ReturnType<typeof emptyData> => ({
    ...emptyData('2026-12-06'),
    skills: [{ id: 's1', name: skill, archived: false, createdAt: 'x' }],
    records: [record]
  })

  it('shows the current skill name', async () => {
    const store = new DataStore(dir)
    await store.save(withRecord('RAG'))
    await store.save(withRecord('Retrieval craft'))
    expect(md()).toContain('Skill: Retrieval craft')
    expect(backups()).toEqual([])
  })

  it('is not rewritten when its content did not change', async () => {
    const store = new DataStore(dir)
    await store.save(withRecord())
    const old = new Date(2020, 0, 1)
    utimesSync(join(dir, 'Records.md'), old, old)
    await store.save(withRecord())
    expect(statSync(join(dir, 'Records.md')).mtime.getFullYear()).toBe(2020)
  })

  it('ignores the hash the screen sends, because main owns it', async () => {
    const store = new DataStore(dir)
    await store.save(withRecord('RAG'))
    const result = await store.save({
      ...withRecord('Agents'),
      recordsFile: { hash: 'stale', writtenAt: 'x' }
    })
    expect(result.recordsFile?.hash).not.toBe('stale')
    expect(backups()).toEqual([])
  })

  it('does not look hand edited after a restore', async () => {
    const store = new DataStore(dir)
    await store.save(emptyData('2026-12-06'))
    await store.save(withRecord()) // backs up the empty version first
    const [name] = await store.listBackups()
    const restored = await store.restore(name)
    await store.save(restored)
    expect(md()).toContain('0 records')
    expect(backups()).toEqual([])
  })
})

describe('resume prompt file name (AC-8)', () => {
  afterEach(() => vi.useRealTimers())

  it('uses the local date and time of the press, then adds a number', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 0, 3, 9, 5, 30))
    const store = new DataStore(dir)
    const first = await store.saveResumePrompt('one')
    const second = await store.saveResumePrompt('two')
    expect(basename(first.path)).toBe('resume-prompt-2026-01-03-0905.md')
    expect(basename(second.path)).toBe('resume-prompt-2026-01-03-0905-2.md')
  })
})
