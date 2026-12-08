import { create } from 'zustand'
import type { Habit, QuestData } from '@shared/schema'
import {
  addHabit as addHabitRule,
  addRecord as addRecordRule,
  applyReview,
  checkPerfectDay,
  deleteHabit as deleteHabitRule,
  editHabit as editHabitRule,
  deleteRecord as deleteRecordRule,
  editRecord as editRecordRule,
  recordError,
  toggleStar as toggleStarRule,
  habitNameError,
  listedHabits,
  overallStreak,
  progressFor,
  restChoicesValid,
  reviewDays,
  toggleHabit,
  toggleRestDay,
  todayFor,
  unprocessedDays,
  type Change,
  type Ctx,
  type RecordDraft,
  type ReviewChoices,
  type ReviewSummary
} from '@shared/rules'
import type { AppInfo } from '@shared/ipc'
import { newId, stamp } from './ids'

export type Phase = 'booting' | 'needsFolder' | 'loading' | 'broken' | 'ready' | 'locked'

export interface Toast {
  id: number
  text: string
}

export type SaveState =
  { kind: 'ok' } | { kind: 'retrying'; reason: string } | { kind: 'rejected'; reason: string }

interface Broken {
  reason: string
  backups: string[]
}

interface QuestState {
  phase: Phase
  info: AppInfo | null
  data: QuestData | null
  today: string
  toasts: Toast[]
  levelUp: number | null
  xpPulse: number
  save: SaveState
  broken: Broken | null
  reviewOpen: boolean
  reviewSummary: ReviewSummary | null
  settingsOpen: boolean
  editingHabitId: string | null
  recordDialog: RecordDialog | null
  screen: Screen

  boot: () => Promise<void>
  loadFolder: () => Promise<void>
  rollover: () => void
  /** Returns why the habit was not saved, or null when it was. */
  addHabit: (input: HabitInput) => string | null
  editHabit: (id: string, input: HabitInput) => string | null
  deleteHabit: (id: string) => void
  toggleHabitToday: (id: string) => void
  setRestDayToday: (on: boolean) => void
  setEditingHabit: (id: string | null) => void
  /** Returns why the record was not saved, or null when it was. */
  addRecord: (draft: RecordDraft) => string | null
  editRecord: (id: string, draft: RecordDraft) => string | null
  deleteRecord: (id: string) => void
  toggleStar: (id: string) => void
  setRecordDialog: (dialog: RecordDialog | null) => void
  setResumeRole: (role: string) => void
  setResumeOutput: (output: QuestData['settings']['resumeOutput']) => void
  applyReviewChoices: (c: ReviewChoices) => void
  dismissReviewSummary: () => void
  setScreen: (s: Screen) => void
  setSettingsOpen: (v: boolean) => void
  setResetHour: (h: number) => void
  recover: (how: { restore: string } | { fresh: true }) => Promise<void>
  toast: (text: string) => void
  flush: () => Promise<boolean>
}

export type Screen = 'camp' | 'habits' | 'quests' | 'records' | 'log'

export interface RecordDialog {
  kind: 'edit' | 'delete'
  id: string
}

export interface HabitInput {
  name: string
  xp: Habit['xp']
  skillId?: string | null
}

const REVIEW_FIRST = 'Finish the day review first.'

const ctx: Ctx = { id: newId, stamp }
let toastSeq = 0

// ---- debounced save: 400 ms after the last change (AC-3) ----
// The forced save starts at 700 ms, not 1 s: AC-3 counts until the data is on disk, so the write needs headroom.
const DEBOUNCE_MS = 400
const MAX_WAIT_MS = 700
let dirty = false
let debounce: ReturnType<typeof setTimeout> | undefined
let maxWait: ReturnType<typeof setTimeout> | undefined
let retry: ReturnType<typeof setTimeout> | undefined
let saving: Promise<boolean> | null = null
let saveBlocked = false // set after main rejects the payload: never retry

export const useQuest = create<QuestState>((set, get) => {
  function toast(text: string): void {
    const id = ++toastSeq
    set((s) => ({ toasts: [...s.toasts, { id, text }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4000)
  }

  function scheduleSave(): void {
    if (saveBlocked) return
    dirty = true
    clearTimeout(debounce)
    debounce = setTimeout(() => void doSave(), DEBOUNCE_MS)
    if (!maxWait) maxWait = setTimeout(() => void doSave(), MAX_WAIT_MS)
  }

  async function doSave(): Promise<boolean> {
    clearTimeout(debounce)
    clearTimeout(maxWait)
    maxWait = undefined
    if (saving) return saving
    if (!dirty || !get().data || saveBlocked) return !saveBlocked
    saving = (async () => {
      let ok: boolean
      for (;;) {
        dirty = false
        const snapshot = get().data!
        try {
          const r = await window.quest.saveData(snapshot)
          set({ save: { kind: 'ok' } })
          clearTimeout(retry)
          if (r.externalCopy)
            toast(`Your file changed outside the app. A copy was kept as ${r.externalCopy}`)
          ok = true
        } catch (e) {
          dirty = true
          const msg =
            e instanceof Error
              ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
              : String(e)
          if (msg.startsWith('INVALID_DATA')) {
            saveBlocked = true
            set({ save: { kind: 'rejected', reason: msg.replace('INVALID_DATA: ', '') } })
          } else {
            set({ save: { kind: 'retrying', reason: msg } })
            clearTimeout(retry)
            retry = setTimeout(() => void doSave(), 10_000)
          }
          ok = false
        }
        if (!dirty || !ok) break // changed again while saving: loop and save once more
      }
      return ok
    })().finally(() => {
      saving = null
    })
    return saving
  }

  /** Every change goes through here: rollover first, apply, report XP, save. */
  function commit(next: QuestData, change?: Change): void {
    const prev = get().data!
    const before = progressFor(prev.xpEvents).level
    const after = progressFor(next.xpEvents).level
    set({ data: next })
    if (change) {
      const gained = change.added.filter((e) => e.amount > 0)
      // every XP change is reported (AC-9): a removed event takes its amount back
      const deltas = [
        ...change.added.map((e) => ({ amount: e.amount, note: e.note, kind: e.kind })),
        ...change.removed.map((e) => ({ amount: -e.amount, note: e.note, kind: e.kind }))
      ]
      for (const d of deltas)
        toast(
          d.kind === 'perfect_day' && d.amount > 0
            ? `Perfect day! +${d.amount} XP`
            : `${d.amount < 0 ? '−' : '+'}${Math.abs(d.amount)} XP · ${d.note}`
        )
      if (gained.length > 0) set((s) => ({ xpPulse: s.xpPulse + 1 }))
      if (after > before && gained.length > 0) {
        set({ levelUp: after })
        toast(`LEVEL UP! You are now level ${after}`)
        setTimeout(() => set({ levelUp: null }), 3000)
      } else if (after < before) {
        toast(`Level adjusted to ${after}`)
      }
    }
    scheduleSave()
  }

  function act(fn: (data: QuestData, today: string) => void): void {
    get().rollover()
    const { data, today, reviewOpen } = get()
    if (!data || reviewOpen) return
    fn(data, today)
  }

  return {
    phase: 'booting',
    info: null,
    data: null,
    today: '',
    toasts: [],
    levelUp: null,
    xpPulse: 0,
    save: { kind: 'ok' },
    broken: null,
    reviewOpen: false,
    reviewSummary: null,
    settingsOpen: false,
    editingHabitId: null,
    recordDialog: null,
    screen: 'camp',

    toast,

    async boot() {
      const info = await window.quest.getAppInfo()
      set({ info })
      if (info.dataFolder === null) set({ phase: 'needsFolder' })
      else await get().loadFolder()
    },

    async loadFolder() {
      set({ phase: 'loading', info: await window.quest.getAppInfo() })
      saveBlocked = false
      dirty = false
      const r = await window.quest.loadData()
      if (r.status === 'locked') return set({ phase: 'locked' })
      if (r.status === 'broken')
        return set({ phase: 'broken', broken: { reason: r.reason, backups: r.backups } })
      set({ data: r.data, phase: 'ready', broken: null, save: { kind: 'ok' } })
      get().rollover()
    },

    /** Owns `today`. Runs every minute, on focus, and before every action (AC-7). */
    rollover() {
      const { data, today } = get()
      if (!data) return
      const next = todayFor(new Date(), data.settings.dayResetHour, data.settings.lastProcessedDay)
      if (next !== today) set({ today: next })
      if (get().reviewOpen) return
      if (unprocessedDays(data, next).length === 0) return
      if (reviewDays(data, next).length === 0) {
        // nothing missed on any past day: settle them without asking
        const r = applyReview(data, next, { did: {}, rest: [] }, ctx)
        commit(r.data)
      } else {
        set({ reviewOpen: true })
      }
    },

    addHabit(input) {
      let error: string | null = REVIEW_FIRST
      act((data, today) => {
        error = habitNameError(data.habits, today, input.name)
        if (error) return
        const added = addHabitRule(data, today, { ...input, skillId: input.skillId ?? null }, ctx)
        const r = checkPerfectDay(added, today, ctx)
        commit(r.data, r)
      })
      return error
    },

    editHabit(id, input) {
      let error: string | null = REVIEW_FIRST
      act((data, today) => {
        const habit = listedHabits(data.habits, today).find((h) => h.id === id)
        error = habit
          ? habitNameError(data.habits, today, input.name, id)
          : 'That habit was removed.'
        if (!habit || error) return
        const skillId = input.skillId === undefined ? habit.skillId : input.skillId
        const r = checkPerfectDay(editHabitRule(data, id, { ...input, skillId }), today, ctx)
        commit(r.data, r)
      })
      return error
    },

    deleteHabit(id) {
      act((data, today) => {
        const r = checkPerfectDay(deleteHabitRule(data, today, id), today, ctx)
        commit(r.data, r)
      })
    },

    toggleHabitToday(id) {
      act((data, today) => {
        const r = toggleHabit(data, today, id, ctx)
        commit(r.data, r)
      })
    },

    setRestDayToday(on) {
      act((data, today) => {
        if (data.restDays.includes(today) === on) return
        const r = toggleRestDay(data, today, ctx)
        if (!r) return toast('No rest days left this month')
        commit(r.data, r)
      })
    },

    addRecord(draft) {
      let error: string | null = REVIEW_FIRST
      act((data) => {
        error = recordError(draft, 'manual')
        if (!error) commit(addRecordRule(data, draft, ctx))
      })
      return error
    },

    editRecord(id, draft) {
      let error: string | null = REVIEW_FIRST
      act((data, today) => {
        const record = data.records.find((r) => r.id === id)
        error = record ? recordError(draft, record.source) : 'That record was removed.'
        if (error) return
        const r = editRecordRule(data, today, id, draft, ctx)
        commit(r.data, r)
      })
      return error
    },

    deleteRecord(id) {
      act((data, today) => {
        const r = deleteRecordRule(data, today, id, ctx)
        commit(r.data, r)
      })
    },

    toggleStar(id) {
      act((data) => commit(toggleStarRule(data, id, ctx)))
    },

    setResumeRole(resumeRole) {
      act((data) => commit({ ...data, settings: { ...data.settings, resumeRole } }))
    },

    setResumeOutput(resumeOutput) {
      act((data) => commit({ ...data, settings: { ...data.settings, resumeOutput } }))
    },

    applyReviewChoices(choices) {
      const { data, today } = get()
      if (!data) return
      if (!restChoicesValid(data, choices.rest)) return toast('Too many rest days for one month')
      const r = applyReview(data, today, choices, ctx)
      const before = progressFor(data.xpEvents).level
      const after = progressFor(r.data.xpEvents).level
      set({ reviewOpen: false, reviewSummary: r.summary })
      commit(r.data)
      if (after < before) toast(`Level adjusted to ${after}`)
      if (after > before) {
        set({ levelUp: after })
        setTimeout(() => set({ levelUp: null }), 3000)
      }
    },

    dismissReviewSummary: () => set({ reviewSummary: null }),
    setScreen: (screen) => set({ screen }),
    setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
    setEditingHabit: (editingHabitId) => set({ editingHabitId }),
    setRecordDialog: (recordDialog) => set({ recordDialog }),

    setResetHour(h) {
      const data = get().data
      if (!data) return
      commit({ ...data, settings: { ...data.settings, dayResetHour: h } })
      get().rollover()
    },

    async recover(how) {
      const data =
        'restore' in how
          ? await window.quest.restoreBackup(how.restore)
          : await window.quest.startFresh()
      set({ data, phase: 'ready', broken: null })
      get().rollover()
    },

    async flush() {
      clearTimeout(retry)
      dirty = dirty || get().save.kind !== 'ok'
      if (saveBlocked) return false
      return doSave()
    }
  }
})

/** Selectors that every screen shares. */
export function useProgress(): ReturnType<typeof progressFor> {
  const events = useQuest((s) => s.data?.xpEvents)
  return progressFor(events ?? [])
}

export function useStreak(): number {
  const habits = useQuest((s) => s.data?.habits)
  const rest = useQuest((s) => s.data?.restDays)
  const today = useQuest((s) => s.today)
  if (!habits || !rest) return 0
  return overallStreak({ habits, restDays: rest }, today)
}
