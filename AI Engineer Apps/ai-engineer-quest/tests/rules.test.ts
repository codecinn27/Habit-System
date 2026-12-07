import { questDataSchema, type QuestData } from '../src/shared/schema'
import { describe, expect, it } from 'vitest'
import {
  addDays,
  addHabit,
  applyReview,
  cappedPenalty,
  emptyData,
  gameDay,
  isPerfect,
  levelFor,
  levelStart,
  overallStreak,
  progressFor,
  rankFor,
  skillXp,
  restChoicesValid,
  reviewDays,
  todayFor,
  toggleHabit,
  toggleRestDay,
  totalXp,
  type Ctx
} from '../src/shared/rules'

function makeCtx(): Ctx {
  let n = 0
  return {
    id: () => `id${++n}`,
    stamp: () => new Date(Date.UTC(2026, 0, 1, 0, 0, ++n)).toISOString()
  }
}

describe('game day (AC-7)', () => {
  it('03:59 counts for the day before, 04:00 for the new day', () => {
    expect(gameDay(new Date(2026, 11, 7, 3, 59), 4)).toBe('2026-12-06')
    expect(gameDay(new Date(2026, 11, 7, 4, 0), 4)).toBe('2026-12-07')
  })
  it('a clock moved backwards never goes behind lastProcessedDay + 1', () => {
    expect(todayFor(new Date(2026, 11, 3, 12), 4, '2026-12-05')).toBe('2026-12-06')
  })
})

describe('levels', () => {
  it('level starts follow the formula', () => {
    expect([1, 2, 3, 4, 5].map(levelStart)).toEqual([0, 100, 250, 450, 700])
  })
  it('levelFor and rankFor', () => {
    expect(levelFor(99)).toBe(1)
    expect(levelFor(100)).toBe(2)
    expect(levelFor(700)).toBe(5)
    expect(rankFor(4)).toBe('Prompt Apprentice')
    expect(rankFor(5)).toBe('Agent Tinkerer')
    expect(rankFor(10)).toBe('RAG Ranger')
    expect(rankFor(15)).toBe('Agent Architect')
    expect(rankFor(20)).toBe('Hireable AI Engineer')
  })
})

describe('habits and perfect day (AC-9)', () => {
  const today = '2026-12-06'
  it('a new habit is required from tomorrow, but a tick today still gives XP', () => {
    const ctx = makeCtx()
    let d = addHabit(emptyData('2026-12-05'), today, { name: 'Code', xp: 30, skillId: null }, ctx)
    expect(d.habits[0].startDay).toBe('2026-12-07')
    const r = toggleHabit(d, today, d.habits[0].id, ctx)
    expect(totalXp(r.data.xpEvents)).toBe(30)
    expect(isPerfect(r.data, today)).toBe(false)
    d = toggleHabit(r.data, today, d.habits[0].id, ctx).data
    expect(totalXp(d.xpEvents)).toBe(0)
  })
  it('perfect day adds +50 and unticking removes it', () => {
    const ctx = makeCtx()
    let d = addHabit(
      emptyData('2026-12-04'),
      '2026-12-04',
      { name: 'Code', xp: 10, skillId: null },
      ctx
    )
    const id = d.habits[0].id
    const r = toggleHabit(d, '2026-12-05', id, ctx)
    expect(totalXp(r.data.xpEvents)).toBe(60)
    d = toggleHabit(r.data, '2026-12-05', id, ctx).data
    expect(totalXp(d.xpEvents)).toBe(0)
  })
  it('a rest day is never perfect and removes the +50', () => {
    const ctx = makeCtx()
    let d = addHabit(
      emptyData('2026-12-04'),
      '2026-12-04',
      { name: 'Code', xp: 10, skillId: null },
      ctx
    )
    d = toggleHabit(d, '2026-12-05', d.habits[0].id, ctx).data
    d = toggleRestDay(d, '2026-12-05', ctx)!.data
    expect(totalXp(d.xpEvents)).toBe(10)
  })
  it('refuses a third rest day in a month (AC-10)', () => {
    const ctx = makeCtx()
    let d = emptyData('2026-12-01')
    d = toggleRestDay(d, '2026-12-02', ctx)!.data
    d = toggleRestDay(d, '2026-12-03', ctx)!.data
    expect(toggleRestDay(d, '2026-12-04', ctx)).toBeNull()
    expect(restChoicesValid(d, ['2026-12-04'])).toBe(false)
  })
  it('overall streak counts perfect days and pauses on rest days', () => {
    const ctx = makeCtx()
    let d = addHabit(
      emptyData('2026-12-01'),
      '2026-12-01',
      { name: 'Code', xp: 10, skillId: null },
      ctx
    )
    const id = d.habits[0].id
    for (const day of ['2026-12-03', '2026-12-05']) d = toggleHabit(d, day, id, ctx).data
    d = toggleRestDay(d, '2026-12-04', ctx)!.data
    expect(overallStreak(d, '2026-12-06')).toBe(2)
  })
})

describe('penalties (AC-11)', () => {
  it('the level floor caps the penalty', () => {
    expect(cappedPenalty(15, 100)).toBe(0)
    expect(cappedPenalty(15, 110)).toBe(10)
    expect(cappedPenalty(15, 140)).toBe(15)
  })
})

describe('Day review (AC-10, AC-11)', () => {
  function setup(): { ctx: Ctx; d: QuestData } {
    const ctx = makeCtx()
    let d = addHabit(
      emptyData('2026-12-01'),
      '2026-12-01',
      { name: 'Code', xp: 30, skillId: null },
      ctx
    )
    d = addHabit(d, '2026-12-01', { name: 'Read', xp: 10, skillId: null }, ctx)
    return { ctx, d }
  }
  it('lists days with missed habits, oldest first', () => {
    const { d } = setup()
    const days = reviewDays(d, '2026-12-05')
    expect(days.map((x) => x.day)).toEqual(['2026-12-02', '2026-12-03', '2026-12-04'])
  })
  it('settles every day once; with no XP a penalty costs nothing', () => {
    const { d, ctx } = setup()
    const r = applyReview(d, '2026-12-05', { did: {}, rest: [] }, ctx)
    expect(r.data.settings.lastProcessedDay).toBe('2026-12-04')
    expect(r.summary).toMatchObject({ days: 3, lost: 0 })
    expect(reviewDays(r.data, '2026-12-05')).toEqual([])
  })
  it('forgotten ticks gain XP and perfect days, rest days skip penalties', () => {
    const { d, ctx } = setup()
    const [a, b] = d.habits.map((h) => h.id)
    const r = applyReview(
      d,
      '2026-12-04',
      { did: { '2026-12-02': [a, b] }, rest: ['2026-12-03'] },
      ctx
    )
    expect(r.summary.gained).toBe(30 + 10 + 50)
    expect(r.summary.restUsed).toBe(1)
    expect(r.data.settings.lastProcessedDay).toBe('2026-12-03')
    expect(progressFor(r.data.xpEvents).total).toBe(90)
  })
  it('a missed habit costs half its XP once there is XP above the level start', () => {
    const { d, ctx } = setup()
    // 60 XP earned on Dec 2 via forgotten ticks (+50 perfect day) puts us at 90
    const first = applyReview(
      d,
      '2026-12-03',
      { did: { '2026-12-02': d.habits.map((h) => h.id) }, rest: [] },
      ctx
    )
    expect(totalXp(first.data.xpEvents)).toBe(90)
    const second = applyReview(first.data, addDays('2026-12-03', 1), { did: {}, rest: [] }, ctx)
    // Dec 3 missed both: floor(30/2)+floor(10/2)=20, level start is 0
    expect(second.summary.lost).toBe(20)
    expect(totalXp(second.data.xpEvents)).toBe(70)
  })
})

describe('new data file (AC-2)', () => {
  it('passes the schema with the spec defaults', () => {
    const d = emptyData('2026-12-06')
    expect(questDataSchema.safeParse(d).success).toBe(true)
    expect(d.settings).toMatchObject({
      dayResetHour: 4,
      resumeOutput: 'bullets',
      lastProcessedDay: '2026-12-06'
    })
  })
})

describe('XP bar values (AC-9)', () => {
  it('reports XP into the level and the XP the level needs', () => {
    const ctx = makeCtx()
    const ev = (amount: number): QuestData['xpEvents'][number] => ({
      id: ctx.id(),
      day: '2026-12-01',
      amount,
      kind: 'habit',
      skillId: null,
      refType: 'habit',
      refId: null,
      note: '',
      createdAt: ctx.stamp()
    })
    expect(progressFor([ev(252)])).toMatchObject({
      level: 3,
      into: 2,
      need: 200,
      rank: 'Prompt Apprentice'
    })
    expect(progressFor([ev(700)])).toMatchObject({
      level: 5,
      into: 0,
      need: 300,
      rank: 'Agent Tinkerer'
    })
  })
  it('floors the running total at 0 after each event, so no hidden debt swallows new XP', () => {
    const ctx = makeCtx()
    const ev = (amount: number): QuestData['xpEvents'][number] => ({
      id: ctx.id(),
      day: '2026-12-01',
      amount,
      kind: 'correction',
      skillId: null,
      refType: 'habit',
      refId: null,
      note: '',
      createdAt: ctx.stamp()
    })
    expect(totalXp([ev(10), ev(-50), ev(30)])).toBe(30)
  })
})

describe('penalty details (AC-11)', () => {
  function withSkill(): { ctx: Ctx; d: QuestData } {
    const ctx = makeCtx()
    let d = addHabit(
      emptyData('2026-12-01'),
      '2026-12-01',
      { name: 'Code', xp: 30, skillId: 'sk1' },
      ctx
    )
    d = addHabit(d, '2026-12-01', { name: 'Read', xp: 15, skillId: 'sk1' }, ctx)
    // 920 XP on the skill: 220 above the level 5 start (700), room for 10 days of 22
    d = {
      ...d,
      xpEvents: [
        {
          id: 'seed',
          day: '2026-12-01',
          amount: 920,
          kind: 'habit',
          skillId: 'sk1',
          refType: 'habit',
          refId: null,
          note: 'seed',
          createdAt: '2025-01-01T00:00:00.000Z'
        }
      ]
    }
    return { ctx, d }
  }

  it('adds the missed habits of a day into one penalty event, with no skill', () => {
    const { ctx, d } = withSkill()
    const r = applyReview(d, '2026-12-03', { did: {}, rest: [] }, ctx)
    const p = r.data.xpEvents.filter((e) => e.kind === 'penalty')
    // floor(30/2) + floor(15/2) = 15 + 7
    expect(p).toMatchObject([
      { day: '2026-12-02', amount: -22, skillId: null, note: 'Missed: Code, Read' }
    ])
  })

  it('never reduces skill XP', () => {
    const { ctx, d } = withSkill()
    const r = applyReview(d, '2026-12-05', { did: {}, rest: [] }, ctx)
    expect(totalXp(r.data.xpEvents)).toBeLessThan(920)
    expect(skillXp(r.data.xpEvents, 'sk1')).toBe(920)
  })

  it('charges nothing on a rest day', () => {
    const { ctx, d } = withSkill()
    const r = applyReview(d, '2026-12-03', { did: {}, rest: ['2026-12-02'] }, ctx)
    expect(r.data.xpEvents.filter((e) => e.kind === 'penalty')).toEqual([])
  })

  it('counts every missed day, with no cap on how many', () => {
    const { ctx, d } = withSkill()
    const r = applyReview(d, '2026-12-12', { did: {}, rest: [] }, ctx)
    expect(r.data.xpEvents.filter((e) => e.kind === 'penalty')).toHaveLength(10)
    expect(r.summary.lost).toBe(220)
  })
})
