import { app, screen } from 'electron'
import { join } from 'path'
import { promises as fs } from 'fs'
import { atomicWrite } from './fsutil'

export interface WindowState {
  x?: number
  y?: number
  width: number
  height: number
  maximized: boolean
}

export interface Config {
  dataFolder: string | null
  window: WindowState
}

export const MIN_W = 1100
export const MIN_H = 700

const DEFAULT: Config = {
  dataFolder: null,
  window: { width: 1280, height: 800, maximized: false }
}

export function configPath(): string {
  return join(app.getPath('userData'), 'config.json')
}

export async function readConfig(): Promise<Config> {
  try {
    const raw = JSON.parse(await fs.readFile(configPath(), 'utf8')) as Partial<Config>
    const w = raw.window
    return {
      dataFolder: typeof raw.dataFolder === 'string' ? raw.dataFolder : null,
      window: {
        x: typeof w?.x === 'number' ? w.x : undefined,
        y: typeof w?.y === 'number' ? w.y : undefined,
        width: Math.max(MIN_W, typeof w?.width === 'number' ? w.width : DEFAULT.window.width),
        height: Math.max(MIN_H, typeof w?.height === 'number' ? w.height : DEFAULT.window.height),
        maximized: w?.maximized === true
      }
    }
  } catch {
    return structuredClone(DEFAULT)
  }
}

export async function writeConfig(cfg: Config): Promise<void> {
  await fs.mkdir(app.getPath('userData'), { recursive: true })
  await atomicWrite(configPath(), JSON.stringify(cfg, null, 2))
}

/** True when the saved window rectangle is mostly visible on some display. */
export function onScreen(w: WindowState): boolean {
  if (w.x === undefined || w.y === undefined) return false
  return screen.getAllDisplays().some((d) => {
    const b = d.workArea
    const overlapW = Math.min(w.x! + w.width, b.x + b.width) - Math.max(w.x!, b.x)
    const overlapH = Math.min(w.y! + w.height, b.y + b.height) - Math.max(w.y!, b.y)
    return overlapW >= 200 && overlapH >= 100
  })
}
