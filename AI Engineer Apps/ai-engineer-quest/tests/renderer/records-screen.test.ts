// What the Records screen and its dialogs render, as static HTML (no DOM, so no clicks).
import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { QuestData } from '../../src/shared/schema'
import { emptyData } from '../../src/shared/rules'

type QuestRecord = QuestData['records'][number]

const record = (over: Partial<QuestRecord> = {}): QuestRecord => ({
  id: 'r1',
  source: 'manual',
  questId: null,
  type: 'project',
  title: 'Alpha',
  date: '2026-10-02',
  datePrecision: 'day',
  skillId: null,
  learned: 'Webhooks',
  built: null,
  value: null,
  link: null,
  starred: false,
  xp: 0,
  createdAt: '2026-10-02T10:00:00.000Z',
  updatedAt: '2026-10-02T10:00:00.000Z',
  ...over
})
const skills = [
  { id: 's1', name: 'Python', archived: false, createdAt: 'x' },
  { id: 's2', name: 'Latin', archived: true, createdAt: 'x' }
]
const data = (records: QuestRecord[] = []): QuestData => ({
  ...emptyData('2026-12-09'),
  skills,
  records
})

// The paths are variables so the node typecheck does not follow them into .tsx files.
const load = (path: string): Promise<Record<string, unknown>> => import(/* @vite-ignore */ path)

async function render(path: string, name: string, state: object): Promise<string> {
  const store = (await load('../../src/renderer/src/store/quest')) as unknown as {
    useQuest: { getInitialState: () => object }
  }
  // a server render reads the store's initial state, so seed that object
  Object.assign(store.useQuest.getInitialState(), { today: '2026-12-10', ...state })
  const component = (await load(path))[name] as FunctionComponent
  return renderToStaticMarkup(createElement(component))
}
const screen = (records: QuestRecord[] = []): Promise<string> =>
  render('../../src/renderer/src/screens/Records', 'Records', { data: data(records) })
const dialog = (kind: 'edit' | 'delete', r: QuestRecord): Promise<string> =>
  render('../../src/renderer/src/components/RecordDialogs', 'RecordDialogs', {
    data: data([r]),
    recordDialog: { kind, id: r.id }
  })
const text = (html: string): string => html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|')
const button = (html: string, label: string): string =>
  html.match(/<button[^>]*>(?:(?!<\/button>).)*<\/button>/g)!.find((b) => b.includes(label))!

beforeEach(() => vi.resetModules())

describe('Records screen', () => {
  it('counts the four stats (AC-1)', async () => {
    const html = text(
      await screen([
        record({ id: 'a', type: 'project', starred: true }),
        record({ id: 'b', type: 'freelance' }),
        record({ id: 'c', type: 'video' }),
        record({ id: 'd', type: 'course' })
      ])
    )
    expect(html).toContain('|RECORDS|4|')
    expect(html).toContain('|PROJECTS|2|')
    expect(html).toContain('|VIDEOS AND COURSES|2|')
    expect(html).toContain('|IN RESUME|1|')
    expect(html).toContain('Showing 4 of 4')
  })

  it('lists newest first with every part of a card (AC-2)', async () => {
    const html = await screen([
      record({ id: 'old', title: 'Older', date: '2026-09-30' }),
      record({
        id: 'new',
        title: 'Newer',
        date: '2026-10',
        datePrecision: 'month',
        skillId: 's1',
        starred: true,
        link: 'https://example.com/x'
      })
    ])
    const titles = [...html.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1])
    expect(titles).toEqual(['Newer', 'Older'])
    for (const part of ['Oct 2026', 'Python', 'Not recorded', 'https://example.com/x'])
      expect(html).toContain(part)
    expect(html).toContain('In resume')
    expect(html).toContain('Use in resume')
  })

  it('names the edit and delete buttons after the record (accessibility)', async () => {
    const html = await screen([record()])
    expect(html).toContain('aria-label="Edit Alpha"')
    expect(html).toContain('aria-label="Delete Alpha"')
    expect(button(html, 'Use in resume')).toContain('aria-pressed="false"')
  })

  it('lists the skills records use, marking archived ones (AC-3)', async () => {
    const html = await screen([record({ skillId: 's2' })])
    expect(html).toContain('All skills')
    expect(html).toContain('Latin (archived)')
    expect(html).not.toContain('>Python<')
  })

  it('explains what to do with no records', async () => {
    expect(await screen()).toContain('No records yet')
  })
})

describe('resume builder', () => {
  it('disables both buttons with nothing starred (AC-9)', async () => {
    const html = await screen([record()])
    expect(html).toContain('Star a few records first.')
    expect(button(html, 'Copy for Claude')).toContain('disabled=""')
    expect(button(html, 'Save as .md')).toContain('disabled=""')
  })

  it('previews the prompt and enables the buttons with a star (AC-8)', async () => {
    const html = await screen([record({ starred: true })])
    expect(html).toContain('Target role: AI Engineer at an SME')
    expect(html).toContain('1. Alpha (Project, general, Oct 2, 2026)')
    expect(button(html, 'Copy for Claude')).not.toContain('disabled=""')
    expect(button(html, 'Resume bullets')).toContain('aria-pressed="true"')
  })
})

describe('record dialogs', () => {
  const questRecord = record({ source: 'quest', questId: 'q1', xp: 150, skillId: 's2' })

  it('offers XP and the archived skill when editing a quest record (AC-5)', async () => {
    const html = await dialog('edit', questRecord)
    expect(html).toContain('XP (10 to 500)')
    expect(html).toContain('Latin (archived)')
  })

  it('has no XP box for a manual record (AC-5)', async () => {
    const html = await dialog('edit', record())
    expect(html).not.toContain('XP (10 to 500)')
    expect(html).not.toContain('Latin')
  })

  it('warns that deleting a quest record takes its XP (AC-6)', async () => {
    const html = await dialog('delete', questRecord)
    expect(html).toContain('role="dialog"')
    expect(html).toContain('Its 150 XP is taken back')
    expect(html).toContain('Keep it')
  })

  it('does not mention XP when deleting a manual record (AC-6)', async () => {
    expect(await dialog('delete', record())).not.toContain('XP is taken back')
  })
})
