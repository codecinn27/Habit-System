import { promises as fs } from 'fs'
import { dirname, join } from 'path'

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

/** Write a temp file, force it to disk, then rename over the target. Retries if Windows holds a lock. */
export async function atomicWrite(target: string, text: string): Promise<void> {
  const tmp = join(dirname(target), `.${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`)
  const handle = await fs.open(tmp, 'w')
  try {
    await handle.writeFile(text, 'utf8')
    await handle.sync()
  } finally {
    await handle.close()
  }
  let lastErr: unknown
  for (let i = 0; i < 3; i++) {
    try {
      await fs.rename(tmp, target)
      return
    } catch (e) {
      lastErr = e
      await sleep(100)
    }
  }
  await fs.rm(tmp, { force: true })
  throw lastErr
}

export async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p)
    return true
  } catch {
    return false
  }
}

/** YYYYMMDD-HHmm in local time, for side copy names. */
export function stampName(d = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}
