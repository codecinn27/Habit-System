import { promises as fs } from 'fs'
import { join } from 'path'
import { createHash } from 'crypto'
import log from 'electron-log/main'
import { questDataSchema, type QuestData } from '../shared/schema'
import { addDays, gameDay } from '../shared/rules/dates'
import { emptyData } from '../shared/rules/engine'
import { renderRecordsMd } from '../shared/markdown/records'
import type { LoadResult, SaveResult } from '../shared/ipc'
import { atomicWrite, exists, stampName } from './fsutil'

const BACKUP_RE = /^quest-data-\d{4}-\d{2}-\d{2}\.json$/
const KEEP_BACKUPS = 14

const hashOf = (text: string): string => createHash('sha256').update(text).digest('hex')

/** Line endings and trailing spaces don't count as an edit of a generated Markdown file. */
const markdownHash = (text: string): string =>
  hashOf(
    text
      .replace(/\r\n?/g, '\n')
      .replace(/[ \t]+$/gm, '')
      .replace(/\n+$/, '')
  )

async function readIfThere(path: string): Promise<string | null> {
  try {
    return await fs.readFile(path, 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw e
  }
}

/** Write `<name>.md`, or `<name>-2.md` and so on, so an earlier file is never replaced. */
async function writeNew(dir: string, name: string, text: string): Promise<string> {
  await fs.mkdir(dir, { recursive: true })
  for (let n = 1; ; n++) {
    const path = join(dir, `${name}${n === 1 ? '' : `-${n}`}.md`)
    try {
      await fs.writeFile(path, text, { encoding: 'utf8', flag: 'wx' })
      return path
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
    }
  }
}

/** The stored hash from a data file that may not pass the full schema. */
function recordsFileIn(text: string | null): QuestData['recordsFile'] {
  try {
    return questDataSchema.shape.recordsFile.parse(JSON.parse(text ?? '').recordsFile)
  } catch {
    return null
  }
}

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM'
  }
}

/** Owns every file in one data folder. One instance per open folder. */
export class DataStore {
  private lastHash: string | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private lockHeld = false
  /** Main owns this: the renderer's copy is ignored on save. */
  private recordsFile: QuestData['recordsFile'] = null

  constructor(readonly folder: string) {}

  private file(...p: string[]): string {
    return join(this.folder, ...p)
  }

  // ---- lock (AC-20) ----

  /** Returns false when a live process in another copy holds the lock. */
  async acquireLock(): Promise<boolean> {
    const lock = this.file('quest-data.lock')
    try {
      const pid = Number((await fs.readFile(lock, 'utf8')).trim())
      if (Number.isInteger(pid) && pid !== process.pid && isAlive(pid)) return false
    } catch {
      // no lock, or unreadable: take it
    }
    await fs.writeFile(lock, String(process.pid), 'utf8')
    this.lockHeld = true
    return true
  }

  async releaseLock(): Promise<void> {
    if (!this.lockHeld) return
    this.lockHeld = false
    await fs.rm(this.file('quest-data.lock'), { force: true })
  }

  // ---- load (AC-2, AC-6) ----

  async listBackups(): Promise<string[]> {
    try {
      return (await fs.readdir(this.file('backups')))
        .filter((n) => BACKUP_RE.test(n))
        .sort()
        .reverse()
    } catch {
      return []
    }
  }

  async load(): Promise<LoadResult> {
    const main = this.file('quest-data.json')
    const backups = await this.listBackups()
    if (!(await exists(main))) {
      if (backups.length > 0) {
        return {
          status: 'broken',
          reason: 'quest-data.json is missing but backups exist.',
          backups
        }
      }
      const data = this.freshData()
      await this.writeNow(data, null)
      return { status: 'new', data, backups }
    }
    try {
      const text = await fs.readFile(main, 'utf8')
      const data = questDataSchema.parse(JSON.parse(text))
      this.lastHash = hashOf(text)
      this.recordsFile = data.recordsFile
      return { status: 'ok', data, backups }
    } catch (e) {
      log.error('load failed', e)
      return { status: 'broken', reason: e instanceof Error ? e.message : String(e), backups }
    }
  }

  freshData(): QuestData {
    const today = gameDay(new Date(), 4)
    return emptyData(addDays(today, -1))
  }

  // ---- save (AC-3, AC-4, AC-5, AC-21) ----

  /** Saves never overlap: each one waits for the one before it. */
  save(data: unknown): Promise<SaveResult> {
    const run = this.queue.then(() => this.saveNow(data))
    this.queue = run.catch(() => undefined)
    return run
  }

  private async saveNow(input: unknown): Promise<SaveResult> {
    const parsed = questDataSchema.safeParse(input)
    if (!parsed.success) {
      const name = `quest-data.rejected-${stampName()}.json`
      await fs
        .writeFile(this.file(name), JSON.stringify(input, null, 2), 'utf8')
        .catch(() => undefined)
      const err = new Error(`INVALID_DATA: kept as ${name}`)
      throw err
    }
    return this.writeNow(parsed.data, true)
  }

  private async writeNow(data: QuestData, check: true | null): Promise<SaveResult> {
    const main = this.file('quest-data.json')
    let externalCopy: string | null = null
    const existing = await fs.readFile(main, 'utf8').catch(() => null)
    if (
      check &&
      existing !== null &&
      this.lastHash !== null &&
      hashOf(existing) !== this.lastHash
    ) {
      externalCopy = `quest-data.external-${stampName()}.json`
      await fs.writeFile(this.file(externalCopy), existing, 'utf8')
    }
    if (existing !== null)
      await this.dailyBackup(addDays(data.settings.lastProcessedDay, 1), existing)
    if (check) await this.writeRecordsMd(data) // creating the file is not a save
    const text = JSON.stringify({ ...data, recordsFile: this.recordsFile }, null, 2)
    await atomicWrite(main, text)
    this.lastHash = hashOf(text)
    return { ok: true, externalCopy, recordsFile: this.recordsFile }
  }

  // ---- generated files (0005 AC-7, AC-8) ----

  /** Keep `Records.md` matching the records, saving a copy first if it was edited elsewhere. */
  private async writeRecordsMd(data: QuestData): Promise<void> {
    const target = this.file('Records.md')
    const text = renderRecordsMd(data.records, data.skills)
    const hash = markdownHash(text)
    const onDisk = await readIfThere(target)
    const diskHash = onDisk === null ? null : markdownHash(onDisk)
    if (diskHash === hash) {
      if (this.recordsFile?.hash !== hash)
        this.recordsFile = { hash, writtenAt: new Date().toISOString() }
      return
    }
    if (onDisk !== null && diskHash !== this.recordsFile?.hash) {
      const stamp = stampName().slice(0, -2) // YYYYMMDD-HHmm
      await writeNew(this.file('.backup'), `Records.edited-${stamp}`, onDisk)
    }
    await atomicWrite(target, text)
    this.recordsFile = { hash, writtenAt: new Date().toISOString() }
  }

  async saveResumePrompt(text: string): Promise<{ path: string }> {
    const s = stampName() // YYYYMMDD-HHmmss
    const date = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`
    const name = `resume-prompt-${date}-${s.slice(9, 13)}`
    return { path: await writeNew(this.file('Resume prompts'), name, text) }
  }

  /** Copy the existing file once per game day, before the first write of that day. */
  private async dailyBackup(day: string, existingText: string): Promise<void> {
    const dir = this.file('backups')
    await fs.mkdir(dir, { recursive: true })
    const target = join(dir, `quest-data-${day}.json`)
    if (!(await exists(target))) {
      await atomicWrite(target, existingText)
      const all = await this.listBackups()
      for (const old of all.slice(KEEP_BACKUPS)) await fs.rm(join(dir, old), { force: true })
    }
  }

  // ---- restore (AC-5, AC-6) ----

  private async copyBroken(prefix: 'broken' | 'before-restore'): Promise<void> {
    const main = this.file('quest-data.json')
    if (await exists(main)) {
      const name =
        prefix === 'broken'
          ? `quest-data.broken-${stampName()}.json`
          : `quest-data.before-restore-${stampName()}.json`
      await fs.copyFile(main, this.file(name))
    }
  }

  async restore(name: string): Promise<QuestData> {
    const names = await this.listBackups()
    if (!names.includes(name)) throw new Error('Backup not found')
    const text = await fs.readFile(this.file('backups', name), 'utf8')
    const backup = questDataSchema.parse(JSON.parse(text))
    // keep the current Records.md hash, so restoring never makes that file look hand edited
    const current = await readIfThere(this.file('quest-data.json'))
    this.recordsFile = this.recordsFile ?? recordsFileIn(current) ?? backup.recordsFile
    const data = { ...backup, recordsFile: this.recordsFile }
    const restored =
      data.recordsFile?.hash === backup.recordsFile?.hash ? text : JSON.stringify(data, null, 2)
    await this.copyBroken('broken')
    await atomicWrite(this.file('quest-data.json'), restored)
    this.lastHash = hashOf(restored)
    return data
  }

  async startFresh(): Promise<QuestData> {
    await this.copyBroken('broken')
    const data = this.freshData()
    const text = JSON.stringify(data, null, 2)
    await atomicWrite(this.file('quest-data.json'), text)
    this.lastHash = hashOf(text)
    return data
  }
}
