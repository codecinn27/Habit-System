// The store reads window.quest; the node typecheck needs its declaration pulled in.
import type {} from '../src/preload/index.d'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyData } from '../src/shared/rules'

// AC-3: every change is on disk no later than 1 second after the first unsaved change,
// even while changes keep coming. A real write takes time, so the save must start early enough.
const WRITE_MS = 50

describe('debounced save (AC-3)', () => {
  let landed: number[]
  let t0: number

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0))
    landed = []
    vi.stubGlobal('window', {
      quest: {
        saveData: () =>
          new Promise((resolve) =>
            setTimeout(() => {
              landed.push(Date.now() - t0)
              resolve({ ok: true, externalCopy: null })
            }, WRITE_MS)
          )
      }
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('lands the first save within 1 s while changes keep coming every 250 ms', async () => {
    const { useQuest } = await import('../src/renderer/src/store/quest')
    useQuest.setState({ phase: 'ready', data: emptyData('2026-12-06'), today: '2026-12-07' })
    t0 = Date.now()
    for (let i = 0; i < 12; i++) {
      useQuest.getState().addHabit({ name: `Habit ${i}`, xp: 10 })
      await vi.advanceTimersByTimeAsync(250)
    }
    await vi.advanceTimersByTimeAsync(2000)
    expect(landed.length).toBeGreaterThan(0)
    expect(landed[0]).toBeLessThanOrEqual(1000)
  })

  it('still saves 400 ms after a single change', async () => {
    const { useQuest } = await import('../src/renderer/src/store/quest')
    useQuest.setState({ phase: 'ready', data: emptyData('2026-12-06'), today: '2026-12-07' })
    t0 = Date.now()
    useQuest.getState().addHabit({ name: 'One', xp: 10 })
    await vi.advanceTimersByTimeAsync(2000)
    expect(landed).toEqual([400 + WRITE_MS])
  })
})
