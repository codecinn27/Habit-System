import { z } from 'zod'

// Shape and allowed values only. Rules that span records live in ./rules.
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const stamp = z.string().min(1)
const score = z
  .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
  .nullable()

export const skillSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  archived: z.boolean(),
  createdAt: stamp
})

export const habitSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  xp: z.union([z.literal(10), z.literal(15), z.literal(20), z.literal(30)]),
  skillId: z.string().nullable(),
  createdDay: day,
  startDay: day,
  deletedDay: day.nullable(),
  doneDays: z.array(day)
})

export const questSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['video', 'project']),
  title: z.string().min(1).max(200),
  url: z.string().nullable(),
  skillId: z.string().nullable(),
  xp: z.number().int().min(10).max(500),
  column: z.enum(['todo', 'doing', 'done']),
  order: z.number(),
  createdAt: stamp,
  startedAt: stamp.nullable(),
  completedAt: stamp.nullable(),
  recordId: z.string().nullable(),
  hidden: z.boolean()
})

export const recordSchema = z.object({
  id: z.string().min(1),
  source: z.enum(['quest', 'manual']),
  questId: z.string().nullable(),
  type: z.enum(['video', 'project', 'course', 'freelance']),
  title: z.string().min(1).max(200),
  date: z.string().min(7),
  datePrecision: z.enum(['day', 'month']),
  skillId: z.string().nullable(),
  learned: z.string(),
  built: z.string().nullable(),
  value: z.string().nullable(),
  link: z.string().nullable(),
  starred: z.boolean(),
  xp: z.number(),
  createdAt: stamp,
  updatedAt: stamp
})

export const dailyLogSchema = z.object({
  day,
  mood: score,
  energy: score,
  wentWell: z.string(),
  didntGoWell: z.string(),
  change: z.string(),
  habitsSnapshot: z.string(),
  questsSnapshot: z.string(),
  createdAt: stamp,
  updatedAt: stamp
})

export const changeSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  sinceDay: day,
  fromLogDay: day,
  status: z.enum(['trying', 'kept', 'dropped']),
  statusDay: day
})

export const xpEventSchema = z.object({
  id: z.string().min(1),
  day,
  amount: z.number().int(),
  kind: z.enum(['habit', 'quest', 'log', 'perfect_day', 'penalty', 'correction']),
  skillId: z.string().nullable(),
  refType: z.enum(['habit', 'quest', 'record', 'log', 'day']),
  refId: z.string().nullable(),
  note: z.string(),
  createdAt: stamp
})

export const questDataSchema = z.object({
  schemaVersion: z.literal(1),
  settings: z.object({
    dayResetHour: z.number().int().min(0).max(23),
    lastProcessedDay: day,
    resumeRole: z.string(),
    resumeOutput: z.enum(['bullets', 'case', 'cover', 'linkedin'])
  }),
  skills: z.array(skillSchema),
  habits: z.array(habitSchema),
  restDays: z.array(day),
  quests: z.array(questSchema),
  records: z.array(recordSchema),
  dailyLogs: z.array(dailyLogSchema),
  changes: z.array(changeSchema),
  xpEvents: z.array(xpEventSchema),
  monthFiles: z.record(
    z.string(),
    z.object({ hash: z.string(), writtenAt: z.string(), detached: z.boolean() })
  ),
  recordsFile: z.object({ hash: z.string(), writtenAt: z.string() }).nullable()
})

export type QuestData = z.infer<typeof questDataSchema>
export type Habit = z.infer<typeof habitSchema>
export type XpEvent = z.infer<typeof xpEventSchema>
export type Skill = z.infer<typeof skillSchema>
