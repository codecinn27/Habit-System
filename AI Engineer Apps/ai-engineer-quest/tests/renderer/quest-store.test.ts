// The store reads window.quest; the node typecheck needs its declaration pulled in.
import type {} from '../../src/preload/index.d'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { Habit, QuestData, XpEvent } from '../../src/shared/schema'
import type { LoadResult } from '../../src/shared/ipc'
import { emptyData, habitStreak } from '../../src/shared/rules'

// window.quest is the boundary to main: faked here. Rules and the store run for real.
type Store = typeof import('../../src/renderer/src/store/quest').useQuest

const habit = (
  id: string,
  name: string,
  xp: 10 | 15 | 20 | 30,
  doneDays: string[] = []
): Habit => ({
  id,
  name,
  xp,
  skillId: null,
  createdDay: '2026-11-19',
  startDay: '2026-11-20',
  deletedDay: null,
  doneDays
})
const seedXp = (amount: number): XpEvent => ({
  id: 'seed',
  day: '2026-11-30',
  amount,
  kind: 'habit',
  skillId: null,
  refType: 'habit',
  refId: null,
  note: 'seed',
  createdAt: '2026-11-30T12:00:00.000Z'
})
function data(lastProcessedDay: string, habits: Habit[] = [], xp = 0): QuestData {
  const d = emptyData(lastProcessedDay)
  d.habits = habits
  d.xpEvents = xp ? [seedXp(xp)] : []
  return d
}

let quest: {
  getAppInfo: Mock
  loadData: Mock
  saveData: Mock
  restoreBackup: Mock
  startFresh: Mock
}
let useQuest: Store

async function boot(load: LoadResult, dataFolder: string | null = 'C:/data'): Promise<void> {
  quest.getAppInfo.mockResolvedValue({
    version: '1.0.0',
    isPackaged: false,
    dataFolder,
    suggestedDataFolder: 'C:/data',
    folderMissing: false
  })
  quest.loadData.mockResolvedValue(load)
  await useQuest.getState().boot()
}
const ok = (d: QuestData): LoadResult => ({ status: 'ok', data: d, backups: [] })
const toasts = (): string[] => useQuest.getState().toasts.map((t) => t.text)
const lastSaved = (): QuestData => quest.saveData.mock.calls.at(-1)![0]

beforeEach(async () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0)) // game day 2026-12-07
  quest = {
    getAppInfo: vi.fn(),
    loadData: vi.fn(),
    saveData: vi.fn().mockResolvedValue({ ok: true, externalCopy: null }),
    restoreBackup: vi.fn(),
    startFresh: vi.fn()
  }
  vi.stubGlobal('window', { quest })
  vi.resetModules()
  useQuest = (await import('../../src/renderer/src/store/quest')).useQuest
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('startup phases', () => {
  it('asks for a data folder when none is configured, without loading (AC-1)', async () => {
    await boot(ok(data('2026-12-06')), null)
    expect(useQuest.getState().phase).toBe('needsFolder')
    expect(quest.loadData).not.toHaveBeenCalled()
  })

  it('opens a new data file on today with no Day review (AC-2)', async () => {
    await boot({ status: 'new', data: data('2026-12-06'), backups: [] })
    const s = useQuest.getState()
    expect([s.phase, s.today, s.reviewOpen]).toEqual(['ready', '2026-12-07', false])
  })

  it('shows recovery with the reason and backups for a broken file (AC-6)', async () => {
    await boot({ status: 'broken', reason: 'bad JSON', backups: ['quest-data-2026-12-06.json'] })
    expect(useQuest.getState()).toMatchObject({
      phase: 'broken',
      broken: { reason: 'bad JSON', backups: ['quest-data-2026-12-06.json'] }
    })
  })

  it('stops at locked when another copy holds the folder (AC-20)', async () => {
    await boot({ status: 'locked' })
    expect(useQuest.getState().phase).toBe('locked')
  })

  it('recovering from a backup reaches ready on that data (AC-6)', async () => {
    await boot({ status: 'broken', reason: 'x', backups: ['b'] })
    const restored = data('2026-12-06', [habit('h1', 'Code', 30)])
    quest.restoreBackup.mockResolvedValue(restored)
    await useQuest.getState().recover({ restore: 'b' })
    expect(quest.restoreBackup).toHaveBeenCalledWith('b')
    expect(useQuest.getState()).toMatchObject({ phase: 'ready', broken: null, data: restored })
  })
})

describe('day engine (AC-7, AC-10)', () => {
  it('opens the Day review when a past day has a missed habit', async () => {
    await boot(ok(data('2026-12-04', [habit('h1', 'Code', 30)])))
    expect(useQuest.getState().reviewOpen).toBe(true)
  })

  it('ignores actions while the review is open, so nothing lands on the wrong day', async () => {
    await boot(ok(data('2026-12-04', [habit('h1', 'Code', 30)])))
    const before = useQuest.getState().data
    useQuest.getState().toggleHabitToday('h1')
    useQuest.getState().addHabit({ name: 'Read', xp: 10 })
    expect(useQuest.getState().data).toBe(before)
  })

  it('settles days with nothing missed without asking, then saves', async () => {
    await boot(ok(data('2026-12-04', [habit('h1', 'Code', 30, ['2026-12-05', '2026-12-06'])])))
    expect(useQuest.getState().reviewOpen).toBe(false)
    expect(useQuest.getState().data!.settings.lastProcessedDay).toBe('2026-12-06')
    await vi.advanceTimersByTimeAsync(1000)
    expect(lastSaved().settings.lastProcessedDay).toBe('2026-12-06')
  })

  it('Apply settles every day, closes the review and shows one summary (AC-11)', async () => {
    await boot(ok(data('2026-12-04', [habit('h1', 'Code', 30), habit('h2', 'Read', 10)], 260)))
    useQuest.getState().applyReviewChoices({ did: { '2026-12-06': ['h2'] }, rest: ['2026-12-05'] })
    const s = useQuest.getState()
    expect(s.reviewOpen).toBe(false)
    // Dec 5 rest: no penalty. Dec 6: +10 for Read, Code missed costs 15, capped at 270 - 250 = 20
    expect(s.reviewSummary).toEqual({ days: 2, gained: 10, lost: 15, restUsed: 1 })
    const penalties = s.data!.xpEvents.filter((e) => e.kind === 'penalty')
    expect(penalties).toMatchObject([{ day: '2026-12-06', amount: -15, skillId: null }])
    await vi.advanceTimersByTimeAsync(1000)
    expect(lastSaved().settings.lastProcessedDay).toBe('2026-12-06')
  })

  it('the review summary shows no XP toasts of its own (AC-9)', async () => {
    await boot(ok(data('2026-12-05', [habit('h1', 'Code', 30)], 200)))
    useQuest.getState().applyReviewChoices({ did: { '2026-12-06': ['h1'] }, rest: [] })
    expect(toasts()).toEqual([])
  })

  it('refuses more rest days than the month allows and keeps the review open', async () => {
    const d = data('2026-12-03', [habit('h1', 'Code', 30)])
    d.restDays = ['2026-12-01']
    await boot(ok(d))
    useQuest.getState().applyReviewChoices({ did: {}, rest: ['2026-12-04', '2026-12-05'] })
    expect(useQuest.getState().reviewOpen).toBe(true)
    expect(toasts()).toContain('Too many rest days for one month')
  })

  it('moves to the new day at 04:00 and opens the review for the day that ended', async () => {
    vi.setSystemTime(new Date(2026, 11, 8, 3, 59, 0))
    await boot(ok(data('2026-12-06', [habit('h1', 'Code', 30)])))
    expect(useQuest.getState().today).toBe('2026-12-07')
    expect(useQuest.getState().reviewOpen).toBe(false)
    vi.setSystemTime(new Date(2026, 11, 8, 4, 0, 0))
    useQuest.getState().rollover()
    expect(useQuest.getState().today).toBe('2026-12-08')
    expect(useQuest.getState().reviewOpen).toBe(true)
  })

  it('an action right after 04:00 runs the rollover first instead of ticking yesterday', async () => {
    vi.setSystemTime(new Date(2026, 11, 8, 3, 59, 0))
    await boot(ok(data('2026-12-06', [habit('h1', 'Code', 30), habit('h2', 'Walk', 10)])))
    useQuest.getState().toggleHabitToday('h1') // counts for Dec 7
    vi.setSystemTime(new Date(2026, 11, 8, 4, 0, 5))
    useQuest.getState().toggleHabitToday('h2')
    const h = useQuest.getState().data!.habits
    expect(h[0].doneDays).toEqual(['2026-12-07'])
    expect(h[1].doneDays).toEqual([])
    expect(useQuest.getState().reviewOpen).toBe(true)
  })

  it('never moves today behind lastProcessedDay + 1 when the clock goes back', async () => {
    await boot(ok(data('2026-12-06')))
    vi.setSystemTime(new Date(2026, 11, 3, 12, 0, 0))
    useQuest.getState().rollover()
    expect(useQuest.getState().today).toBe('2026-12-07')
  })

  it('a new reset hour is saved and applied at the next check (AC-14)', async () => {
    vi.setSystemTime(new Date(2026, 11, 8, 2, 0, 0))
    await boot(ok(data('2026-12-06')))
    expect(useQuest.getState().today).toBe('2026-12-07')
    useQuest.getState().setResetHour(1)
    expect(useQuest.getState().today).toBe('2026-12-08')
    await vi.advanceTimersByTimeAsync(1000)
    expect(lastSaved().settings.dayResetHour).toBe(1)
  })
})

describe('XP feedback (AC-8, AC-9)', () => {
  it('a tick shows a toast with the amount and habit, and starts a hop', async () => {
    await boot(ok(data('2026-12-06', [habit('h1', 'Code', 30), habit('h2', 'Read', 10)])))
    useQuest.getState().toggleHabitToday('h1')
    expect(toasts()).toEqual(['+30 XP · Code'])
    expect(useQuest.getState().xpPulse).toBe(1)
  })

  it('crossing into a new level shows LEVEL UP for 3 seconds plus a toast', async () => {
    await boot(ok(data('2026-12-06', [habit('h1', 'Code', 30), habit('h2', 'Read', 10)], 90)))
    useQuest.getState().toggleHabitToday('h1')
    expect(useQuest.getState().levelUp).toBe(2)
    expect(toasts()).toContain('LEVEL UP! You are now level 2')
    await vi.advanceTimersByTimeAsync(2999)
    expect(useQuest.getState().levelUp).toBe(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(useQuest.getState().levelUp).toBeNull()
  })

  it('an untick shows the XP taken back, with no hop', async () => {
    await boot(ok(data('2026-12-06', [habit('h1', 'Code', 30), habit('h2', 'Read', 10)])))
    useQuest.getState().toggleHabitToday('h1')
    await vi.advanceTimersByTimeAsync(4000)
    useQuest.getState().toggleHabitToday('h1')
    expect(toasts()).toEqual(['−30 XP · Code'])
    expect(useQuest.getState().xpPulse).toBe(1)
  })

  it('a rest day that removes the perfect day bonus says so', async () => {
    await boot(ok(data('2026-12-06', [habit('h1', 'Code', 30)])))
    useQuest.getState().toggleHabitToday('h1')
    await vi.advanceTimersByTimeAsync(4000)
    useQuest.getState().setRestDayToday(true)
    expect(toasts()).toEqual(['−50 XP · Perfect day'])
  })

  it('a level drop from an undo shows a plain toast, no celebration', async () => {
    await boot(ok(data('2026-12-06', [habit('h1', 'Code', 30), habit('h2', 'Read', 10)], 90)))
    useQuest.getState().toggleHabitToday('h1')
    await vi.advanceTimersByTimeAsync(3000)
    useQuest.getState().toggleHabitToday('h1')
    expect(toasts()).toContain('Level adjusted to 1')
    expect(useQuest.getState().levelUp).toBeNull()
  })

  it('toasts disappear after 4 seconds', async () => {
    await boot(ok(data('2026-12-06', [habit('h1', 'Code', 30), habit('h2', 'Read', 10)])))
    useQuest.getState().toggleHabitToday('h1')
    await vi.advanceTimersByTimeAsync(4000)
    expect(toasts()).toEqual([])
  })

  it('refuses a third rest day this month with a toast', async () => {
    const d = data('2026-12-06')
    d.restDays = ['2026-12-01', '2026-12-02']
    await boot(ok(d))
    useQuest.getState().setRestDayToday(true)
    expect(toasts()).toEqual(['No rest days left this month'])
    expect(useQuest.getState().data!.restDays).toEqual(['2026-12-01', '2026-12-02'])
  })
})

describe('saving (AC-3, AC-19, AC-21)', () => {
  it('saves 400 ms after a single change, once', async () => {
    await boot(ok(data('2026-12-06')))
    useQuest.getState().addHabit({ name: 'Code', xp: 30 })
    await vi.advanceTimersByTimeAsync(399)
    expect(quest.saveData).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(quest.saveData).toHaveBeenCalledTimes(1)
    expect(lastSaved().habits.map((h) => h.name)).toEqual(['Code'])
  })

  it('flush saves a pending change right away and reports success (close)', async () => {
    await boot(ok(data('2026-12-06')))
    useQuest.getState().addHabit({ name: 'Code', xp: 30 })
    await expect(useQuest.getState().flush()).resolves.toBe(true)
    expect(lastSaved().habits).toHaveLength(1)
  })

  it('flush with nothing pending saves nothing and reports success', async () => {
    await boot(ok(data('2026-12-06')))
    await expect(useQuest.getState().flush()).resolves.toBe(true)
    expect(quest.saveData).not.toHaveBeenCalled()
  })

  it('a failed save shows the reason, keeps the change, and retries every 10 seconds', async () => {
    await boot(ok(data('2026-12-06')))
    quest.saveData.mockRejectedValueOnce(
      new Error("Error invoking remote method 'data:save': Error: EPERM: operation not permitted")
    )
    useQuest.getState().addHabit({ name: 'Code', xp: 30 })
    await vi.advanceTimersByTimeAsync(400)
    expect(useQuest.getState().save).toEqual({
      kind: 'retrying',
      reason: 'EPERM: operation not permitted'
    })
    expect(useQuest.getState().data!.habits).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(9999)
    expect(quest.saveData).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(quest.saveData).toHaveBeenCalledTimes(2)
    expect(useQuest.getState().save).toEqual({ kind: 'ok' })
  })

  it('flush reports failure while saves keep failing, so closing can ask Retry or Quit', async () => {
    await boot(ok(data('2026-12-06')))
    quest.saveData.mockRejectedValue(new Error('EBUSY'))
    useQuest.getState().addHabit({ name: 'Code', xp: 30 })
    await expect(useQuest.getState().flush()).resolves.toBe(false)
    quest.saveData.mockResolvedValue({ ok: true, externalCopy: null })
    await expect(useQuest.getState().flush()).resolves.toBe(true)
  })

  it('data main rejects as invalid is never sent again, and the warning says so', async () => {
    await boot(ok(data('2026-12-06')))
    quest.saveData.mockRejectedValue(
      new Error(
        "Error invoking remote method 'data:save': Error: INVALID_DATA: kept as quest-data.rejected-1.json"
      )
    )
    useQuest.getState().addHabit({ name: 'Code', xp: 30 })
    await vi.advanceTimersByTimeAsync(400)
    expect(useQuest.getState().save).toEqual({
      kind: 'rejected',
      reason: 'kept as quest-data.rejected-1.json'
    })
    useQuest.getState().addHabit({ name: 'Read', xp: 10 })
    await vi.advanceTimersByTimeAsync(20_000)
    expect(quest.saveData).toHaveBeenCalledTimes(1)
    await expect(useQuest.getState().flush()).resolves.toBe(false)
  })

  it('names the external copy in a toast when the file changed outside the app', async () => {
    await boot(ok(data('2026-12-06')))
    quest.saveData.mockResolvedValueOnce({
      ok: true,
      externalCopy: 'quest-data.external-20261207-120000.json'
    })
    useQuest.getState().addHabit({ name: 'Code', xp: 30 })
    await vi.advanceTimersByTimeAsync(400)
    expect(toasts()).toEqual([
      'Your file changed outside the app. A copy was kept as quest-data.external-20261207-120000.json'
    ])
  })
})

describe('habit actions (0001.3)', () => {
  const state = (): ReturnType<Store['getState']> => useQuest.getState()
  const habits = (): Habit[] => state().data!.habits
  const total = (): number => state().data!.xpEvents.reduce((sum, e) => sum + e.amount, 0)
  const open = (...h: Habit[]): Promise<void> => boot(ok(data('2026-12-06', h)))
  const nextDay = (): void => {
    vi.setSystemTime(new Date(2026, 11, 8, 12, 0, 0))
    state().rollover()
  }

  it('adds a trimmed habit at the bottom, starting tomorrow with no skill (AC-2)', async () => {
    await open(habit('h1', 'Code', 30))
    expect(state().addHabit({ name: '  Read  ', xp: 15 })).toBeNull()
    expect(habits().at(-1)).toMatchObject({
      name: 'Read',
      xp: 15,
      skillId: null,
      createdDay: '2026-12-07',
      startDay: '2026-12-08'
    })
  })

  it.each([
    ['', 'Give the habit a name.'],
    ['x'.repeat(61), 'Keep the name to 60 characters or fewer.'],
    ['CODE', 'You already have a habit with that name.']
  ])('refuses the name %j with a reason and saves nothing (AC-2)', async (name, reason) => {
    await open(habit('h1', 'Code', 30))
    expect(state().addHabit({ name, xp: 15 })).toBe(reason)
    await vi.advanceTimersByTimeAsync(1000)
    expect(habits()).toHaveLength(1)
    expect(quest.saveData).not.toHaveBeenCalled()
  })

  it('ticks a new habit for XP today, then counts it from tomorrow (AC-2, AC-3, AC-4)', async () => {
    await open()
    state().addHabit({ name: 'Read', xp: 15, skillId: 'sk' })
    const id = habits()[0].id
    state().toggleHabitToday(id)
    expect(state().data!.xpEvents).toMatchObject([{ amount: 15, skillId: 'sk', kind: 'habit' }])
    nextDay()
    state().toggleHabitToday(id)
    expect(habitStreak(habits()[0], [], state().today)).toBe(1)
  })

  it('gives the perfect day bonus once and takes it back on untick (AC-7)', async () => {
    await open(habit('h1', 'Code', 30), habit('h2', 'Read', 10))
    state().toggleHabitToday('h1')
    state().toggleHabitToday('h2')
    expect(total()).toBe(90)
    expect(toasts()).toContain('Perfect day! +50 XP')
    state().toggleHabitToday('h2')
    expect(total()).toBe(30)
    expect(toasts()).toContain('−50 XP · Perfect day')
  })

  it('edits from today on and keeps XP already earned (AC-5)', async () => {
    await open(habit('h1', 'Code', 30), habit('h2', 'Read', 10))
    state().toggleHabitToday('h1')
    expect(state().editHabit('h1', { name: 'Ship', xp: 10, skillId: 'sk' })).toBeNull()
    expect(habits()[0]).toMatchObject({ name: 'Ship', xp: 10, skillId: 'sk' })
    expect(state().data!.xpEvents).toMatchObject([{ amount: 30, skillId: null, note: 'Code' }])
    state().toggleHabitToday('h1')
    expect(total()).toBe(0)
    state().toggleHabitToday('h1')
    expect(state().data!.xpEvents).toMatchObject([{ amount: 10, skillId: 'sk', note: 'Ship' }])
  })

  it('keeps the skill when an edit leaves it out, and clears it on None (AC-5)', async () => {
    await open({ ...habit('h1', 'Code', 30), skillId: 'sk' })
    state().editHabit('h1', { name: 'Code', xp: 20 })
    expect(habits()[0].skillId).toBe('sk')
    state().editHabit('h1', { name: 'Code', xp: 20, skillId: null })
    expect(habits()[0].skillId).toBeNull()
  })

  it('refuses an edit that takes another habit name (AC-5)', async () => {
    await open(habit('h1', 'Code', 30), habit('h2', 'Read', 10))
    expect(state().editHabit('h1', { name: 'read', xp: 30 })).toBe(
      'You already have a habit with that name.'
    )
    expect(habits()[0].name).toBe('Code')
  })

  it('refuses to edit a habit that does not exist (AC-5)', async () => {
    await open()
    expect(state().editHabit('nope', { name: 'X', xp: 10 })).toBe('That habit was removed.')
  })

  it('keeps a deleted habit due today and drops it tomorrow (AC-6)', async () => {
    await open(habit('h1', 'Code', 30, ['2026-12-06']), habit('h2', 'Read', 10, ['2026-12-06']))
    state().toggleHabitToday('h2')
    state().deleteHabit('h1')
    expect(habits()[0].deletedDay).toBe('2026-12-08')
    expect(total()).toBe(10) // no perfect day: the deleted habit still counts today
    expect(habits()[0].doneDays).toEqual(['2026-12-06'])
  })

  it('gives no penalty and no review on a rest day, and pauses the streak (AC-8)', async () => {
    await open(habit('h1', 'Code', 30, ['2026-12-06']))
    state().setRestDayToday(true)
    nextDay()
    expect(state().reviewOpen).toBe(false)
    expect(state().data!.xpEvents).toEqual([])
    expect(habitStreak(habits()[0], state().data!.restDays, state().today)).toBe(1)
  })

  it('restores the perfect day bonus when a rest day is undone (AC-7, AC-8)', async () => {
    await open(habit('h1', 'Code', 30))
    state().toggleHabitToday('h1')
    state().setRestDayToday(true)
    expect(total()).toBe(30)
    state().setRestDayToday(false)
    expect(total()).toBe(80)
    expect(state().data!.restDays).toEqual([])
  })

  it('tells the add and edit forms to finish the day review first', async () => {
    await boot(ok(data('2026-12-04', [habit('h1', 'Code', 30)])))
    const reason = 'Finish the day review first.'
    expect(state().addHabit({ name: 'Read', xp: 10 })).toBe(reason)
    expect(state().editHabit('h1', { name: 'Ship', xp: 10 })).toBe(reason)
    state().deleteHabit('h1')
    expect(habits()[0].deletedDay).toBeNull()
  })
})

describe('record actions in the store', () => {
  const state = (): ReturnType<Store['getState']> => useQuest.getState()
  const records = (): QuestData['records'] => state().data!.records
  const draft = {
    title: 'FAQ bot',
    type: 'freelance' as const,
    skillId: null,
    month: '2026-10',
    day: '',
    learned: 'Retrieval',
    built: '',
    value: '',
    link: '',
    xp: ''
  }
  const questRecord = {
    id: 'r1',
    source: 'quest' as const,
    questId: 'q1',
    type: 'project' as const,
    title: 'Lead qualifier',
    date: '2026-12-05',
    datePrecision: 'day' as const,
    skillId: null,
    learned: 'Webhooks',
    built: null,
    value: null,
    link: null,
    starred: false,
    xp: 150,
    createdAt: '2026-12-05T10:00:00.000Z',
    updatedAt: '2026-12-05T10:00:00.000Z'
  }
  const open = (): Promise<void> =>
    boot(ok({ ...data('2026-12-06', [], 150), records: [questRecord] }))

  it('adds a record, saves it and gives no XP (AC-4)', async () => {
    await open()
    expect(state().addRecord(draft)).toBeNull()
    await vi.advanceTimersByTimeAsync(1000)
    expect(lastSaved().records).toHaveLength(2)
    expect(lastSaved().xpEvents).toHaveLength(1)
    expect(toasts()).toEqual([])
  })

  it('returns the reason and saves nothing for a bad draft (AC-4)', async () => {
    await open()
    expect(state().addRecord({ ...draft, title: ' ' })).toBe('Give it a title.')
    await vi.advanceTimersByTimeAsync(1000)
    expect(quest.saveData).not.toHaveBeenCalled()
  })

  it('reports an XP correction and the lower level (AC-5)', async () => {
    await open()
    const edit = {
      ...draft,
      title: 'Lead qualifier',
      type: 'project' as const,
      month: '2026-12',
      day: '5',
      xp: '50'
    }
    expect(state().editRecord('r1', edit)).toBeNull()
    expect(toasts()).toEqual(['−100 XP · Lead qualifier', 'Level adjusted to 1'])
  })

  it('refuses to edit a record that is gone (AC-5)', async () => {
    await open()
    expect(state().editRecord('nope', draft)).toBe('That record was removed.')
  })

  it('takes the XP back on delete (AC-6)', async () => {
    await open()
    state().deleteRecord('r1')
    expect(records()).toEqual([])
    expect(toasts()[0]).toBe('−150 XP · Lead qualifier')
  })

  it('saves the star, the target role and the output (AC-8)', async () => {
    await open()
    state().toggleStar('r1')
    state().setResumeRole('Automation Lead')
    state().setResumeOutput('linkedin')
    await vi.advanceTimersByTimeAsync(1000)
    expect(lastSaved().records[0].starred).toBe(true)
    expect(lastSaved().settings).toMatchObject({
      resumeRole: 'Automation Lead',
      resumeOutput: 'linkedin'
    })
  })

  it('changes nothing while the day review is open', async () => {
    await boot(ok({ ...data('2026-12-04', [habit('h1', 'Code', 30)]), records: [questRecord] }))
    expect(state().addRecord(draft)).toBe('Finish the day review first.')
    state().toggleStar('r1')
    state().deleteRecord('r1')
    expect(records()).toEqual([questRecord])
  })
})
