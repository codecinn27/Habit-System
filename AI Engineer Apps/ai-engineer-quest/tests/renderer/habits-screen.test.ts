// What the Habits screen renders, as static HTML (no DOM, so no clicks).
import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Habit, QuestData } from '../../src/shared/schema'
import { emptyData } from '../../src/shared/rules'

const TODAY = '2026-12-10'
const habit = (over: Partial<Habit> = {}): Habit => ({
  id: 'a',
  name: 'Anki',
  xp: 20,
  skillId: null,
  createdDay: '2026-12-01',
  startDay: '2026-12-02',
  deletedDay: null,
  doneDays: [],
  ...over
})
const data = (over: Partial<QuestData> = {}): QuestData => ({
  ...emptyData('2026-12-09'),
  ...over
})

// The paths are variables so the node typecheck does not follow them into .tsx files.
const load = (path: string): Promise<Record<string, unknown>> => import(/* @vite-ignore */ path)

async function render(
  path: string,
  name: string,
  d: QuestData,
  props: object = {}
): Promise<string> {
  const store = (await load('../../src/renderer/src/store/quest')) as unknown as {
    useQuest: { getInitialState: () => object }
  }
  // a server render reads the store's initial state, so seed that object
  Object.assign(store.useQuest.getInitialState(), { data: d, today: TODAY })
  const component = (await load(path))[name] as FunctionComponent<object>
  return renderToStaticMarkup(createElement(component, props))
}
const today = (d: QuestData): Promise<string> =>
  render('../../src/renderer/src/screens/HabitsToday', 'HabitsToday', d)

beforeEach(() => vi.resetModules())

describe('Habits Today tab', () => {
  it('shows the stat cards, add form and message with no habits (AC-1, AC-10)', async () => {
    const html = await today(data())
    for (const text of ['TODAY', 'PERFECT DAYS', '30 DAY RATE', 'LONGEST STREAK'])
      expect(html).toContain(text)
    expect(html).toContain('add a habit to start')
    expect(html).toContain('aria-label="Add a habit"')
    expect(html).toContain('No habits yet. Add your first one above.')
    expect(html).not.toContain('Rest day today')
    expect(html).not.toContain('before it started')
  })

  it('starts the add form at 15 XP with a 60 character limit (AC-2)', async () => {
    const html = await today(data())
    expect(html).toContain('<option value="15" selected="">')
    expect(html).toContain('maxLength="60"')
  })

  it('offers active skills only (AC-2)', async () => {
    const skill = { id: 's1', name: 'Python', archived: false, createdAt: 'x' }
    const html = await today(
      data({ skills: [skill, { ...skill, id: 's2', name: 'Latin', archived: true }] })
    )
    expect(html).toContain('Python')
    expect(html).not.toContain('Latin')
  })

  it('gives each row its controls, summary and legend (AC-3, AC-9)', async () => {
    const skill = { id: 's1', name: 'Python', archived: false, createdAt: 'x' }
    const html = await today(
      data({ skills: [skill], habits: [habit({ skillId: 's1', doneDays: ['2026-12-02'] })] })
    )
    expect(html).toContain('+20 XP per check')
    expect(html).toContain('aria-pressed="false" aria-label="Done today: Anki"')
    expect(html).toContain('aria-label="Last 5 weeks: 1 of 8 required days done"')
    expect(html).toContain('aria-label="Edit Anki"')
    expect(html).toContain('aria-label="Delete Anki"')
    for (const text of ['missed', 'rest day', 'before it started']) expect(html).toContain(text)
  })

  it('tags a habit that starts tomorrow and rates it "new" (AC-2, AC-3)', async () => {
    const html = await today(
      data({ habits: [habit({ createdDay: TODAY, startDay: '2026-12-11' })] })
    )
    expect(html).toContain('>starts tomorrow</span>')
    expect(html).toMatch(/>new<\/dd><\/div><\/dl>/)
  })

  it('keeps edit but not delete on a habit removed after today (AC-6)', async () => {
    const html = await today(data({ habits: [habit({ deletedDay: '2026-12-11' })] }))
    expect(html).toContain('removed after today')
    expect(html).toContain('aria-label="Edit Anki"')
    expect(html).not.toContain('aria-label="Delete Anki"')
  })

  it.each([
    [[], '2 of 2', 'Rest day today', false],
    [['2026-11-05', '2026-12-01'], '1 of 2', 'Rest day today', false],
    [['2026-12-01', '2026-12-03'], '0 of 2', 'Rest day today', true],
    [['2026-12-01', TODAY], '0 of 2', 'Undo rest day', false]
  ])('with rest days %j shows %s left and "%s" (AC-8)', async (restDays, left, label, off) => {
    const html = await today(data({ habits: [habit()], restDays }))
    const button = html.match(new RegExp(`<button[^>]*>${label}</button>`))?.[0]
    expect(html.replaceAll('<!-- -->', '')).toContain(`${left} left this month`)
    expect(button).toBeDefined()
    expect(button!.includes('disabled=""')).toBe(off)
  })
})

describe('Habits screen and edit dialog', () => {
  it('opens on the Today tab (AC-11)', async () => {
    const html = await render('../../src/renderer/src/screens/Habits', 'Habits', data())
    expect(html).toMatch(/aria-pressed="true"[^>]*>Today<\/button>/)
    for (const tab of ['Week', 'Month', 'Year']) expect(html).toContain(`>${tab}</button>`)
  })

  it('fills the dialog with the habit, keeping its archived skill on offer (AC-5)', async () => {
    const skill = { id: 's2', name: 'Latin', archived: true, createdAt: 'x' }
    const h = habit({ skillId: 's2', xp: 30 })
    const html = await render(
      '../../src/renderer/src/components/EditHabit',
      'EditHabit',
      data({ skills: [skill], habits: [h] }),
      { habit: h }
    )
    expect(html).toContain('role="dialog"')
    expect(html).toContain('value="Anki"')
    expect(html).toContain('<option value="30" selected="">')
    expect(html).toContain('<option value="s2" selected="">Latin (archived)</option>')
  })
})
