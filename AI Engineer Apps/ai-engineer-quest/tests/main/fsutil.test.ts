import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { atomicWrite, exists, stampName } from '../../src/main/fsutil'

let dir: string
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'quest-fsutil-'))
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe('atomicWrite (AC-4)', () => {
  it('creates the target with the exact text', async () => {
    await atomicWrite(join(dir, 'a.json'), '{"x":1}')
    expect(readFileSync(join(dir, 'a.json'), 'utf8')).toBe('{"x":1}')
  })

  it('replaces an existing file completely and leaves no temp file', async () => {
    writeFileSync(join(dir, 'a.json'), 'old content that is much longer than the new one')
    await atomicWrite(join(dir, 'a.json'), 'new')
    expect(readFileSync(join(dir, 'a.json'), 'utf8')).toBe('new')
    expect(readdirSync(dir)).toEqual(['a.json'])
  })

  it('keeps unicode text intact', async () => {
    await atomicWrite(join(dir, 'u.json'), '習慣 🔥 ✓')
    expect(readFileSync(join(dir, 'u.json'), 'utf8')).toBe('習慣 🔥 ✓')
  })

  it('throws when the rename keeps failing, and cleans up its temp file', async () => {
    mkdirSync(join(dir, 'target')) // a folder cannot be replaced by a file
    writeFileSync(join(dir, 'target', 'keep.txt'), 'x')
    await expect(atomicWrite(join(dir, 'target'), 'data')).rejects.toThrow()
    expect(readdirSync(dir)).toEqual(['target'])
  })
})

describe('exists', () => {
  it('is true for a file and a folder, false for a missing path', async () => {
    writeFileSync(join(dir, 'f'), '')
    expect(await exists(join(dir, 'f'))).toBe(true)
    expect(await exists(dir)).toBe(true)
    expect(await exists(join(dir, 'missing'))).toBe(false)
  })
})

describe('stampName', () => {
  it('formats local time as YYYYMMDD-HHmmss with zero padding', () => {
    expect(stampName(new Date(2026, 0, 5, 3, 4, 9))).toBe('20260105-030409')
  })
})
