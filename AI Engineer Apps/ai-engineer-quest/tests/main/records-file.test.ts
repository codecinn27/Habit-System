import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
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
