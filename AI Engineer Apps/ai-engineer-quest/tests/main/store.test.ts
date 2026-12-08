import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { promises as fs, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { emptyData } from '../../src/shared/rules'
import { DataStore } from '../../src/main/store'

vi.mock('electron-log/main', () => ({ default: { error: vi.fn(), info: vi.fn() } }))

// Real files in a throwaway folder: the file system is the thing under test here.
let dir: string
let store: DataStore
const main = (): string => join(dir, 'quest-data.json')
const readMain = (): unknown => JSON.parse(readFileSync(main(), 'utf8'))
const files = (): string[] => readdirSync(dir).sort()
const backups = (): string[] => readdirSync(join(dir, 'backups')).sort()
const valid = (lastProcessedDay = '2026-12-06'): ReturnType<typeof emptyData> =>
  emptyData(lastProcessedDay)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0)) // game day 2026-12-07
  dir = mkdtempSync(join(tmpdir(), 'quest-store-'))
  store = new DataStore(dir)
})

afterEach(() => {
  vi.useRealTimers()
  rmSync(dir, { recursive: true, force: true })
})

describe('load (AC-2, AC-6)', () => {
  it('creates a fresh file in an empty folder, settled up to yesterday, with no backup', async () => {
    const r = await store.load()
    expect(r.status).toBe('new')
    expect(readMain()).toMatchObject({
      schemaVersion: 1,
      settings: { dayResetHour: 4, resumeOutput: 'bullets', lastProcessedDay: '2026-12-06' },
      skills: [],
      habits: [],
      quests: [],
      records: [],
      dailyLogs: [],
      xpEvents: []
    })
    expect(files()).toEqual(['quest-data.json'])
  })

  it('loads a valid file as ok and lists backups newest first', async () => {
    writeFileSync(main(), JSON.stringify(valid()))
    await fs.mkdir(join(dir, 'backups'))
    for (const d of ['2026-12-01', '2026-12-03', '2026-12-02'])
      writeFileSync(join(dir, 'backups', `quest-data-${d}.json`), '{}')
    writeFileSync(join(dir, 'backups', 'notes.txt'), 'not a backup')
    const r = await store.load()
    expect(r.status).toBe('ok')
    expect(r.status !== 'locked' && r.backups).toEqual([
      'quest-data-2026-12-03.json',
      'quest-data-2026-12-02.json',
      'quest-data-2026-12-01.json'
    ])
  })

  it('reports unreadable JSON as broken and leaves the file untouched', async () => {
    writeFileSync(main(), '{ "schemaVersion": 1, oops')
    const r = await store.load()
    expect(r.status).toBe('broken')
    expect(readFileSync(main(), 'utf8')).toBe('{ "schemaVersion": 1, oops')
    expect(files()).toEqual(['quest-data.json'])
  })

  it('reports a file that fails validation as broken', async () => {
    writeFileSync(main(), JSON.stringify({ schemaVersion: 7 }))
    expect((await store.load()).status).toBe('broken')
    expect(readFileSync(main(), 'utf8')).toBe('{"schemaVersion":7}')
  })

  it('reports a missing file as broken when backups exist, instead of starting empty', async () => {
    await fs.mkdir(join(dir, 'backups'))
    writeFileSync(join(dir, 'backups', 'quest-data-2026-12-01.json'), JSON.stringify(valid()))
    const r = await store.load()
    expect(r).toMatchObject({ status: 'broken', reason: expect.stringMatching(/missing/) })
    expect(files()).toEqual(['backups'])
  })
})

describe('save (AC-4, AC-19, AC-21)', () => {
  it('writes the data and leaves no temp file behind', async () => {
    await store.load()
    const d = valid()
    d.settings.resumeRole = 'AI engineer'
    expect(await store.save(d)).toMatchObject({ ok: true, externalCopy: null })
    expect(readMain()).toMatchObject({ settings: { resumeRole: 'AI engineer' } })
    expect(files().filter((n) => n.endsWith('.tmp'))).toEqual([])
  })

  it('queues overlapping saves so the last one sent is what ends on disk', async () => {
    await store.load()
    const all = Array.from({ length: 20 }, (_, i) => {
      const d = valid()
      d.settings.resumeRole = `save-${i}`
      return store.save(d)
    })
    await Promise.all(all)
    expect(readMain()).toMatchObject({ settings: { resumeRole: 'save-19' } })
  })

  it('rejects invalid data, keeps the payload aside and never touches the main file', async () => {
    await store.load()
    const before = readFileSync(main(), 'utf8')
    await expect(store.save({ schemaVersion: 2, junk: true })).rejects.toThrow(
      /^INVALID_DATA: kept as quest-data\.rejected-\d{8}-\d{6}\.json$/
    )
    const rejected = files().find((n) => n.startsWith('quest-data.rejected-'))!
    expect(JSON.parse(readFileSync(join(dir, rejected), 'utf8'))).toEqual({
      schemaVersion: 2,
      junk: true
    })
    expect(readFileSync(main(), 'utf8')).toBe(before)
  })

  it('a rejected save does not block the next valid one in the queue', async () => {
    await store.load()
    const bad = store.save({ nope: 1 })
    const d = valid()
    d.settings.resumeRole = 'after bad'
    const good = store.save(d)
    await expect(bad).rejects.toThrow(/INVALID_DATA/)
    await expect(good).resolves.toMatchObject({ ok: true })
    expect(readMain()).toMatchObject({ settings: { resumeRole: 'after bad' } })
  })

  it('keeps a copy of a file changed on disk by someone else before overwriting it', async () => {
    writeFileSync(main(), JSON.stringify(valid()))
    await store.load()
    const edited = valid()
    edited.settings.resumeRole = 'edited by hand'
    writeFileSync(main(), JSON.stringify(edited))
    const r = await store.save(valid())
    expect(r.externalCopy).toMatch(/^quest-data\.external-\d{8}-\d{6}\.json$/)
    expect(JSON.parse(readFileSync(join(dir, r.externalCopy!), 'utf8'))).toMatchObject({
      settings: { resumeRole: 'edited by hand' }
    })
  })

  it('makes no external copy when only the app itself wrote the file', async () => {
    await store.load()
    await store.save(valid())
    expect((await store.save(valid())).externalCopy).toBeNull()
  })
})

describe('daily backups (AC-5)', () => {
  it('copies the existing file before the first save of the day, named by that day', async () => {
    writeFileSync(main(), JSON.stringify(valid()))
    const original = readFileSync(main(), 'utf8')
    await store.load()
    await store.save({ ...valid(), settings: { ...valid().settings, resumeRole: 'first' } })
    expect(backups()).toEqual(['quest-data-2026-12-07.json'])
    expect(readFileSync(join(dir, 'backups', 'quest-data-2026-12-07.json'), 'utf8')).toBe(original)
  })

  it('keeps the first copy of the day when more saves follow', async () => {
    writeFileSync(main(), JSON.stringify(valid()))
    const original = readFileSync(main(), 'utf8')
    await store.load()
    for (const role of ['a', 'b', 'c'])
      await store.save({ ...valid(), settings: { ...valid().settings, resumeRole: role } })
    expect(readFileSync(join(dir, 'backups', 'quest-data-2026-12-07.json'), 'utf8')).toBe(original)
  })

  it('keeps only the newest 14 backups', async () => {
    writeFileSync(main(), JSON.stringify(valid()))
    await fs.mkdir(join(dir, 'backups'))
    for (let i = 1; i <= 15; i++)
      writeFileSync(
        join(dir, 'backups', `quest-data-2026-11-${String(i).padStart(2, '0')}.json`),
        '{}'
      )
    await store.load()
    await store.save(valid())
    const b = backups()
    expect(b).toHaveLength(14)
    expect(b[0]).toBe('quest-data-2026-11-03.json')
    expect(b.at(-1)).toBe('quest-data-2026-12-07.json')
  })
})

describe('restore and start fresh (AC-5, AC-6)', () => {
  async function withBackup(): Promise<string> {
    await fs.mkdir(join(dir, 'backups'))
    const b = valid('2026-12-01')
    b.settings.resumeRole = 'from backup'
    writeFileSync(join(dir, 'backups', 'quest-data-2026-12-02.json'), JSON.stringify(b))
    return 'quest-data-2026-12-02.json'
  }

  it('restores a backup after copying the current file aside', async () => {
    const name = await withBackup()
    writeFileSync(main(), '{ broken')
    const data = await store.restore(name)
    expect(data.settings.resumeRole).toBe('from backup')
    expect(readMain()).toMatchObject({ settings: { resumeRole: 'from backup' } })
    const aside = files().filter((n) => n.startsWith('quest-data.broken-'))
    expect(aside).toHaveLength(1)
    expect(readFileSync(join(dir, aside[0]), 'utf8')).toBe('{ broken')
  })

  it('treats the restored file as its own write, so the next save makes no external copy', async () => {
    const name = await withBackup()
    writeFileSync(main(), JSON.stringify(valid()))
    await store.load()
    await store.restore(name)
    expect((await store.save(valid())).externalCopy).toBeNull()
  })

  it('refuses a backup name that is not in the folder listing', async () => {
    await withBackup()
    writeFileSync(main(), JSON.stringify(valid()))
    await expect(store.restore('quest-data-2026-01-01.json')).rejects.toThrow('Backup not found')
    await expect(store.restore('../quest-data.json')).rejects.toThrow('Backup not found')
    expect(files().some((n) => n.startsWith('quest-data.broken-'))).toBe(false)
  })

  it('refuses a backup that fails validation and leaves the main file alone', async () => {
    await fs.mkdir(join(dir, 'backups'))
    writeFileSync(join(dir, 'backups', 'quest-data-2026-12-02.json'), '{"schemaVersion":9}')
    writeFileSync(main(), '{ broken')
    await expect(store.restore('quest-data-2026-12-02.json')).rejects.toThrow()
    expect(readFileSync(main(), 'utf8')).toBe('{ broken')
  })

  it('starts fresh after copying the broken file aside', async () => {
    writeFileSync(main(), '{ broken')
    const data = await store.startFresh()
    expect(data.habits).toEqual([])
    expect(data.settings.lastProcessedDay).toBe('2026-12-06')
    expect(readMain()).toEqual(data)
    const aside = files().filter((n) => n.startsWith('quest-data.broken-'))
    expect(readFileSync(join(dir, aside[0]), 'utf8')).toBe('{ broken')
  })

  it('starts fresh with no copy when there was no main file', async () => {
    await store.startFresh()
    expect(files()).toEqual(['quest-data.json'])
  })
})

describe('data folder lock (AC-20)', () => {
  const lock = (): string => join(dir, 'quest-data.lock')

  it('takes a free folder and writes its own process id', async () => {
    expect(await store.acquireLock()).toBe(true)
    expect(readFileSync(lock(), 'utf8')).toBe(String(process.pid))
  })

  it('refuses a folder held by another running process', async () => {
    writeFileSync(lock(), String(process.ppid))
    expect(await store.acquireLock()).toBe(false)
    expect(readFileSync(lock(), 'utf8')).toBe(String(process.ppid))
  })

  it('takes over a lock left by a process that no longer runs', async () => {
    writeFileSync(lock(), '999999')
    expect(await store.acquireLock()).toBe(true)
    expect(readFileSync(lock(), 'utf8')).toBe(String(process.pid))
  })

  it('takes over an unreadable lock', async () => {
    writeFileSync(lock(), 'garbage')
    expect(await store.acquireLock()).toBe(true)
  })

  it('releases only a lock it holds', async () => {
    writeFileSync(lock(), String(process.ppid))
    await store.releaseLock()
    expect(readFileSync(lock(), 'utf8')).toBe(String(process.ppid))
    rmSync(lock())
    await store.acquireLock()
    await store.releaseLock()
    expect(files()).not.toContain('quest-data.lock')
  })
})
