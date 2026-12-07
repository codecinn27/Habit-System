import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

// Electron is the boundary: userData points at a throwaway folder, one 1920x1032 display.
const env = vi.hoisted(() => ({ userData: '' }))
vi.mock('electron', () => ({
  app: { getPath: () => env.userData },
  screen: {
    getAllDisplays: () => [{ workArea: { x: 0, y: 0, width: 1920, height: 1032 } }]
  }
}))

import { MIN_H, MIN_W, onScreen, readConfig, writeConfig } from '../../src/main/config'

beforeEach(() => {
  env.userData = mkdtempSync(join(tmpdir(), 'quest-config-'))
})
afterEach(() => rmSync(env.userData, { recursive: true, force: true }))

const cfgFile = (): string => join(env.userData, 'config.json')

describe('readConfig (AC-1, AC-13)', () => {
  it('returns the first run default when there is no config', async () => {
    expect(await readConfig()).toEqual({
      dataFolder: null,
      window: { width: 1280, height: 800, maximized: false }
    })
  })

  it('returns the default for a config that is not valid JSON', async () => {
    writeFileSync(cfgFile(), '{ nope')
    expect((await readConfig()).dataFolder).toBeNull()
  })

  it('reads the saved folder and window', async () => {
    writeFileSync(
      cfgFile(),
      JSON.stringify({
        dataFolder: 'D:/vault/Quest data',
        window: { x: 10, y: 20, width: 1300, height: 900, maximized: true }
      })
    )
    expect(await readConfig()).toEqual({
      dataFolder: 'D:/vault/Quest data',
      window: { x: 10, y: 20, width: 1300, height: 900, maximized: true }
    })
  })

  it('never opens smaller than 1100x700', async () => {
    writeFileSync(cfgFile(), JSON.stringify({ window: { width: 640, height: 480 } }))
    const { window } = await readConfig()
    expect([window.width, window.height]).toEqual([MIN_W, MIN_H])
    expect([MIN_W, MIN_H]).toEqual([1100, 700])
  })

  it('ignores fields of the wrong type', async () => {
    writeFileSync(
      cfgFile(),
      JSON.stringify({ dataFolder: 42, window: { x: 'a', width: 'wide', maximized: 'yes' } })
    )
    expect(await readConfig()).toEqual({
      dataFolder: null,
      window: { x: undefined, y: undefined, width: 1280, height: 800, maximized: false }
    })
  })
})

describe('writeConfig', () => {
  it('saves what readConfig reads back', async () => {
    const cfg = {
      dataFolder: 'C:/data',
      window: { x: 5, y: 6, width: 1200, height: 750, maximized: false }
    }
    await writeConfig(cfg)
    expect(JSON.parse(readFileSync(cfgFile(), 'utf8'))).toEqual(cfg)
    expect(await readConfig()).toEqual(cfg)
  })
})

describe('onScreen (AC-13)', () => {
  const at = (x?: number, y?: number): Parameters<typeof onScreen>[0] => ({
    x,
    y,
    width: 1200,
    height: 750,
    maximized: false
  })
  it('accepts a window on the display', () => {
    expect(onScreen(at(100, 100))).toBe(true)
  })
  it('rejects a window far off every display', () => {
    expect(onScreen(at(-20000, -20000))).toBe(false)
  })
  it('rejects a window with only a sliver left on screen', () => {
    expect(onScreen(at(1800, 100))).toBe(false) // 120 px visible, needs 200
    expect(onScreen(at(1700, 100))).toBe(true) // 220 px visible
  })
  it('rejects a window with no saved position', () => {
    expect(onScreen(at())).toBe(false)
  })
})
