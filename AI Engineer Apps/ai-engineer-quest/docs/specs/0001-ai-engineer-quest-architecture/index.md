# 0001. AI Engineer Quest desktop app architecture

**Date**: 2026-12-06
**Status**: Accepted

## Summary

AI Engineer Quest is a Windows desktop app (built with Electron) that turns learning AI engineering into a pixel art game: daily habits, a quest board for YouTube videos and projects, a list of everything you finished, and a nightly self review saved as one Markdown file per month. This spec fixes the stack (electron-vite, React, TypeScript, Tailwind), where your data lives (one JSON file plus readable Markdown files in your Obsidian vault), the shared game rules (XP, levels, streaks, penalties), and how the five screens fit together. Six child specs, one per part of the app, hold the acceptance criteria you build and check against.

## Structure

| Child spec | What it covers | Supports |
|---|---|---|
| [0001-app-shell-and-data.md](0001-app-shell-and-data.md) | Window, sidebar with the character, data file, backups, settings, day rollover, Day review and penalties | The foundation every screen uses |
| [0002-camp.md](0002-camp.md) | Home screen: camp scene, today's habits, current project, skill levels, adding and archiving skills | Sidebar 1: Camp |
| [0003-habits.md](0003-habits.md) | Habit dashboard, add, edit and delete habits, 5 week grid, streaks, rest days, perfect day bonus | Sidebar 2: Habits |
| [0004-quest-board.md](0004-quest-board.md) | YouTube and project quests, drag and drop kanban, the quest complete dialog | Sidebar 3: Quest board |
| [0005-records-and-resume.md](0005-records-and-resume.md) | Every record, past work you add by hand, starring, `Records.md`, the resume prompt builder | Sidebar 4: Records |
| [0006-daily-log.md](0006-daily-log.md) | Nightly review, monthly `.md` files, the "Changes I'm adapting" list, protection for your Obsidian edits | Sidebar 5: Daily log |

Everything below this line is the cross child contract: every child builds on it and none may redefine it.

## Decision

**Chosen option**: Option 1: Electron (electron-vite + electron-builder) with React, TypeScript and Tailwind, storing data as one JSON file plus generated Markdown files in the vault.

Build a single window, local only, single user Electron app for Windows that keeps all game state in one validated JSON file inside the vault and writes readable Markdown copies (records, monthly logs, resume prompts) next to it, with zero running cost and no server.

**Implementation skills**: `electron-dev` (`pedronauck/skills`, `.claude/skills/electron-dev/`) · `typescript-advanced-types` (`wshobson/agents`, `.claude/skills/typescript-advanced-types/`) · `vercel-composition-patterns` (`vercel-labs/agent-skills`, `.claude/skills/vercel-composition-patterns/`) · `tailwind-4-docs` (`lombiq/tailwind-agent-skills`, `.claude/skills/tailwind-4-docs/`) · `zustand` (`lobehub/lobehub`, `.claude/skills/zustand/`) · `vitest` (`antfu/skills`, `.claude/skills/vitest/`) · `playwright-cli` (`microsoft/playwright-cli`, `.claude/skills/playwright-cli/`) · `webapp-testing` (`anthropics/skills`, `.claude/skills/webapp-testing/`)

## Proposed stack

Versions are as of December 2026 knowledge; check the current major versions when you scaffold.

| Layer | Choice | Reason |
|---|---|---|
| App type | Electron desktop app, one window, local only, no server or accounts | You asked for a desktop app; local only means zero running cost and it works offline. |
| Build tooling | electron-vite (dev server and builds for main, preload and renderer) | One config for all three Electron parts with fast reloads, and the `electron-dev` skill is written for it. |
| Packaging | electron-builder, Windows NSIS installer (a normal setup.exe), unsigned, no auto update | Windows only for v1; signing and updates cost money and setup you don't need for personal use. |
| Language | TypeScript, strict mode | Typos in XP, dates and streak math get caught before the app runs, and you already use it. |
| UI framework | React | Your Next.js skills carry over directly, and it has the drag and drop and form libraries this app needs. |
| Styling | Tailwind CSS v4, plus the Silkscreen and Pixelify Sans fonts bundled in the app | Matches your stack; theme colors live in one place; bundled fonts keep the pixel look offline. |
| App state | Zustand store in the renderer (the UI process) | A small, simple store that fits one user's data held in memory; the `zustand` skill covers its patterns. |
| Drag and drop | @dnd-kit (core and sortable) | Maintained, works with mouse and keyboard, and handles sorting within and between columns. Runner up: native HTML drag and drop (no keyboard support). |
| Validation | zod schemas shared by main and renderer | Checks the data file on load and every IPC message (messages between the UI and the main process), so a bad file or bug never silently corrupts data. |
| Storage | One file, `quest-data.json`, in the data folder; atomic writes (write a temp file, then rename) | Your data is small (thousands of items over years); one readable file is the simplest thing Claude and you can open. |
| Readable outputs | Generated Markdown: `Records.md`, `Daily logs/YYYY-MM.md`, `Resume prompts/*.md` | Obsidian, your kb search and Claude Code read notes, not app internals. |
| Backups | Daily copy of `quest-data.json`, newest 14 kept | A bad save or a bug can always be undone by one day at most. |
| Network | YouTube oEmbed lookups (a free public endpoint that returns a video's title and thumbnail) and thumbnail images only | No API keys, no accounts, nothing else leaves the machine. |
| Claude | Copy a generated prompt to the clipboard, or save it as `.md` | Free, no API key; the API stays a later option. |
| Dates | Small pure functions over `YYYY-MM-DD` strings, no date library | The game day rules are simple and fully unit tested; one less dependency. Runner up: date-fns. |
| IDs | `crypto.randomUUID()` | Built in, no dependency. |
| Tests | Vitest for everything in `src/shared` (rules, schema, Markdown writers) | The game rules are where bugs would hurt; they are pure functions and cheap to test. Playwright end to end tests come later (see Follow-up). |
| Logging | electron-log, writing to a local file in Windows app data | When something breaks you have a log to read; no telemetry. |
| Version control | One git repo, `Habit-System`, holds the app, the notes and the data | One place to commit and one off machine copy; the app can be split into its own repo later if you want it as a portfolio piece. |

## Folder layout

```
AI Engineer Apps/
  .gitignore                 data guard: ignores Quest data/backups/
  ai-engineer-quest/         the app, part of the Habit-System repo
    .gitignore               node_modules/, out/, dist/, release/, *.log
    .claude/skills/          installed agent skills
    docs/specs/              this spec
    docs/design/sprites/     pixel art PNGs (copy into src/renderer/assets/sprites/)
    docs/design/art-src/     Python scripts that drew the sprites (Pillow)
    src/main/                window, IPC handlers, file IO, backups, oEmbed lookup
    src/preload/             the window.quest API (contextBridge)
    src/shared/              types, zod schema, rules (pure), Markdown writers (pure)
    src/renderer/            React app: screens, components, store, fonts, sprites
    tests/                   Vitest tests for src/shared
  Quest data/                your data, committed to Habit-System except backups/
    quest-data.json
    quest-data.lock          held while the app runs (process id); stops two copies writing
    quest-data.*.json        side copies: broken, external, rejected (the app never deletes them)
    Records.md
    .backup/                 your edited copies of Records.md
    Daily logs/2026-12.md
    Daily logs/.backup/      copies of month files you edited in Obsidian
    Resume prompts/
    backups/                 quest-data-YYYY-MM-DD.json, newest 14
```

App config lives outside the data folder, in `%APPDATA%/AI Engineer Quest/config.json`: `{ dataFolder, window: { x, y, width, height, maximized } }`. It has to live there because the app must know where the data folder is before it can open it.

## Data model (`quest-data.json`)

Confirmed in the design conversation. All days are game days written as `YYYY-MM-DD` (see Game rules); timestamps are ISO strings.

```ts
interface QuestData {
  schemaVersion: 1
  settings: {
    dayResetHour: number            // 0 to 23, default 4
    lastProcessedDay: string        // newest day whose penalties are settled; a new file starts at yesterday
    resumeRole: string              // default "AI Engineer at an SME"
    resumeOutput: 'bullets' | 'case' | 'cover' | 'linkedin'   // default 'bullets'
  }
  skills: { id: string; name: string; archived: boolean; createdAt: string }[]
  habits: {
    id: string; name: string; xp: 10 | 15 | 20 | 30; skillId: string | null
    createdDay: string; startDay: string   // startDay = createdDay + 1: required from then
    deletedDay: string | null              // on delete, set to tomorrow: not required from that day on
    doneDays: string[]                     // days this habit was ticked (may include createdDay)
  }[]
  restDays: string[]
  quests: {
    id: string; kind: 'video' | 'project'; title: string
    url: string | null; skillId: string | null   // the thumbnail is built from the video ID in url
    xp: number                             // 10 to 500
    column: 'todo' | 'doing' | 'done'; order: number
    createdAt: string; startedAt: string | null; completedAt: string | null
    recordId: string | null; hidden: boolean   // hidden: cleared from the Done column
  }[]
  records: {
    id: string; source: 'quest' | 'manual'; questId: string | null
    type: 'video' | 'project' | 'course' | 'freelance'; title: string
    date: string; datePrecision: 'day' | 'month'; skillId: string | null
    learned: string; built: string | null; value: string | null; link: string | null
    starred: boolean; xp: number            // XP it gave; 0 for manual records
    createdAt: string; updatedAt: string
  }[]
  dailyLogs: {
    day: string; mood: 1 | 2 | 3 | 4 | 5 | null; energy: 1 | 2 | 3 | 4 | 5 | null
    wentWell: string; didntGoWell: string; change: string
    learned: string                         // version 2 (0006)
    checks: { [changeId: string]: boolean } // version 2: "Did you do it?" answers
    writtenDay: string                      // version 2: later than day means backfilled
    habitsSnapshot: string                  // e.g. "3/5", taken at first save, refreshed by edits the same day
    questsSnapshot: string                  // e.g. 'Finished "RAG chatbot"'
    createdAt: string; updatedAt: string
  }[]
  changes: {
    id: string; text: string; sinceDay: string; fromLogDay: string | null   // null: added directly, or unlinked
    askFromDay: string                                                      // version 2: first night it is asked
    status: 'trying' | 'kept' | 'dropped'; statusDay: string   // statusDay: when the status last changed
  }[]
  xpEvents: {
    id: string; day: string; amount: number    // signed, the amount actually applied
    kind: 'habit' | 'quest' | 'log' | 'perfect_day' | 'penalty' | 'correction'
    skillId: string | null; refType: 'habit' | 'quest' | 'record' | 'log' | 'day'; refId: string | null
    note: string; createdAt: string
  }[]
  monthFiles: { [month: string]: { hash: string; writtenAt: string; detached: boolean } }   // written by main only
  recordsFile: { hash: string; writtenAt: string } | null                                   // written by main only
}
```

| Entity | Key | Relationships |
|---|---|---|
| Skill | `id`, name unique among active skills (case insensitive) | 1 to many Habits, Quests, Records, XP events (all optional) |
| Habit | `id` | many done days (embedded); optional Skill |
| Rest day | the day | none; at most 2 per calendar month |
| Quest | `id` | 0 or 1 Record (set when completed); optional Skill |
| Record | `id` | from 0 or 1 Quest; optional Skill |
| Daily log | the day (unique) | 0 or 1 linked Change; answers many Changes (`checks`) |
| Change | `id` | from 0 or 1 Daily log |
| XP event | `id` | points at a habit, quest, record, log or day |
| Month file | `YYYY-MM` | renders that month's Daily logs and Changes |
| Records file | one | renders every Record into `Records.md` |

Refinements to the confirmed model: `startDay` (a new habit is required from tomorrow, so adding one never spoils today); `deletedDay` (a soft delete that takes effect tomorrow, so deleting a habit never rewrites past days and can't make today perfect); `statusDay` on changes (so a change settled this month shows in this month's file); `recordsFile` (the hash of the last `Records.md` written). The stored thumbnail was dropped: it is built from the video ID instead.

**Validation scope.** The zod schema checks shape and allowed values only (types, enums, ranges, date formats). Rules that span records (2 rest days a month, unique done days, one log per day) live in `src/shared/rules` with tests, so one hand edit never makes the whole file unreadable.

**Derived, never stored**: total XP, level, rank, XP into the level, skill XP and skill level, overall streak, per habit streak, best streak and 30 day rate, perfect days, counts on every screen.

**Schema changes**: `schemaVersion` starts at 1; [0006](0006-daily-log.md) moves it to 2 (the fields marked "version 2", plus `settings.resumeIncludeLearning`). A later version adds a migration function from N to N+1 that runs on load, after a backup copy is written.

## Game rules

Every child uses these rules. They live as pure functions in `src/shared/rules/` with Vitest tests.

**Game day.** `gameDay(now, resetHour)` is the local calendar date of `now` minus `resetHour` hours. With the default 4, Dec 7 at 03:59 is still Dec 6 and Dec 7 at 04:00 is Dec 7. "Today" lives in the store and changes only in the rollover check, which runs every minute, on window focus, and at the start of every action; it is `max(gameDay(now), lastProcessedDay + 1 day)`, so a clock moved backwards never reopens settled days. A changed reset hour takes effect at the next rollover check, and Settings warns first when the new hour would end today right away.

**Required habits on a day D**: habits with `startDay <= D` and (`deletedDay` is null or `D < deletedDay`). Deleting a habit sets `deletedDay` to tomorrow, so it still counts today. A day with no required habits neither extends nor breaks any streak.

**XP sources**

| Source | XP | Skill XP |
|---|---|---|
| Habit ticked for a day | the habit's XP (10, 15, 20 or 30) | same amount, if the habit has a skill |
| Quest completed | the card's XP (10 to 500; video starts at 60, project at 150) | same amount, if the quest has a skill |
| Daily log saved for a day (first save only, started on that day; backfills give 0) | +15 | none |
| Perfect day (at least one required habit, all done) | +50 | none |
| Manual record (past work) | 0 | none |

**Levels.** Going from level L to L+1 needs `100 + 50 * (L - 1)` XP, so level L starts at `100 * (L - 1) + 25 * (L - 1) * (L - 2)` total XP (Lv 2 at 100, Lv 3 at 250, Lv 4 at 450, Lv 5 at 700). Ranks: Lv 1 to 4 Prompt Apprentice, 5 to 9 Agent Tinkerer, 10 to 14 RAG Ranger, 15 to 19 Agent Architect, 20 and up Hireable AI Engineer. Skill level is `floor(skillXP / 100) + 1`.

**Totals.** Total XP is a running total of all XP events in `createdAt` order, floored at 0 after each event, so no hidden debt ever swallows new XP. A skill's XP is the same running total over the events carrying that skill.

**Same day undo.** Unticking a habit today, or losing a perfect day today, deletes the matching XP event for today (it was never earned).

**Perfect day bonus.** After any change that touches today, if today is perfect and has no `perfect_day` event, add +50; if it is no longer perfect, remove today's `perfect_day` event. In the Day review, a past day that becomes perfect through "I did it" gets its +50 dated that day, before that day's penalties are worked out. A rest day is never a perfect day: marking today as a rest day removes today's +50 (ticks still give their habit XP).

**Overall streak** (the flame in the sidebar). Walk back one day at a time, starting today if today is perfect, else yesterday: a rest day or a day with no required habits is skipped (paused); a perfect day adds 1; any other day stops the count. Stop at the first habit's `startDay`.

**Per habit streak.** The same walk for one habit: done adds 1, a rest day is skipped, a required day not done stops it. Best streak is the longest such run in its history. The 30 day rate is required days done divided by required days, over the 30 days ending yesterday, skipping rest days; with no required days yet it shows "new". A tick on the day a habit was created shows as done in its grid but counts toward no streak or rate (that day is not required).

**Penalties.** For each unprocessed day D (after `lastProcessedDay`, before today), oldest first, once the Day review is applied: if D is a rest day, nothing. Otherwise each required habit not done costs `floor(habit XP / 2)`. The day's penalties are added up and recorded as one `penalty` event (`refType: 'day'`, the note lists the missed habits), capped as a whole so total XP never drops below the start of the current level (skip the event if the capped amount is 0). Penalties never carry a skill, so skill XP never drops. There is no cap on the number of days processed. Then set `lastProcessedDay` to D.

**Rest days.** At most 2 per calendar month (by the day's month). A rest day skips penalties and pauses streaks. Today and unprocessed days can be marked or unmarked; settled days are locked.

**Corrections.** Deleting a quest record, or changing its XP, writes a `correction` event for the difference (carrying the record's skill). Changing a quest record's skill writes two corrections: minus its XP on the old skill and plus its XP on the new one. Corrections can lower your level, because they fix a mistake rather than punish one. Deleting a habit changes no past XP.

**Celebrations.** When a positive event moves you into a higher level, show the LEVEL UP overlay for 3 seconds plus a toast. Any level drop (a correction, or a same day undo such as unticking a habit) shows a plain toast ("Level adjusted to N"), no celebration.

## Process model and IPC surface

- **Main process** (Node.js side): owns every file read and write, backups, the config file, the data folder lock, the oEmbed lookup, the clipboard and opening links. All writes go through one queue, so two saves never overlap. Main alone writes `monthFiles` and `recordsFile` (the hashes of generated files), ignoring the renderer's copy.
- **Preload**: exposes exactly the functions below as `window.quest` through `contextBridge`; nothing else from Node or Electron reaches the UI.
- **Renderer** (the React UI): holds `QuestData` and "today" in the Zustand store, applies the game rules from `src/shared`, and saves through `window.quest.saveData` 400 ms after the last change, and never more than 1 second after the first unsaved change (a debounce with a 1 second maximum wait). Before the window closes, main asks the renderer to flush and waits up to 2 seconds; if that save fails, the window asks "Retry" or "Quit without saving".
- **Window settings**: `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`, one instance only (`requestSingleInstanceLock`), and a Content Security Policy of `default-src 'self'; img-src 'self' data: https://i.ytimg.com; style-src 'self' 'unsafe-inline'; script-src 'self'`.
- Main validates every argument with the zod schemas and accepts only file names it generated itself (never a path from the UI).

| `window.quest` function | Channel | Input | Output | Errors |
|---|---|---|---|---|
| `getAppInfo()` | `app:info` | none | `{ version, isPackaged, dataFolder \| null, suggestedDataFolder }` | none |
| `chooseDataFolder(mode)` | `config:choose-folder` | `'first-run' \| 'change'` | `{ dataFolder, hasData }`, or null if cancelled | folder not writable |
| `switchDataFolder(mode)` | `config:switch-folder` | `'move' \| 'use-existing'` (acts on the folder main last picked) | `{ dataFolder }` | move failed (nothing switched) |
| `loadData()` | `data:load` | none | `{ status: 'ok' \| 'new' \| 'broken', data?, backups?: string[] }` | read failure |
| `saveData(data)` | `data:save` | `QuestData` | `{ ok: true, monthFiles, recordsFile, conflicts: string[], externalCopy: string \| null }` | invalid data (payload kept as `quest-data.rejected-<stamp>.json`), write failure |
| `listBackups()` | `data:list-backups` | none | backup names, newest first | none |
| `restoreBackup(name)` | `data:restore` | a name from `listBackups` | `QuestData` (the current file is copied aside first) | not found |
| `readMonthFile(month)` | `files:read-month` | `'YYYY-MM'` | `{ text }`, or null if missing | none |
| `resolveMonthConflict(month, choice)` | `files:resolve-month` | `'YYYY-MM'`, `'keep-file' \| 'use-app'` | `{ monthFiles }` | none |
| `saveResumePrompt(text)` | `files:save-resume` | string up to 200 KB | `{ path }` | write failure |
| `fetchYouTube(url)` | `net:youtube` | a YouTube video URL | `{ title, author }`, or null on failure or after 5 s | none (null) |
| `openExternal(url)` | `shell:open-external` | an `http` or `https` URL | nothing | other schemes rejected |
| `copyText(text)` | `clipboard:write` | string | nothing | none |
| `openDataFolder()` | `shell:open-data-folder` | none | nothing | none |
| `onFlushRequest(cb)` | `app:flush` (main to renderer) | none | the renderer saves, then sends `app:flushed` | none |

**On every save** (main, in this order, using the pure writers in `src/shared/markdown/`):
1. **Lock**: at startup main writes `quest-data.lock` with its process id; if another live process holds it, the app says "Already open in another copy" and quits.
2. **External edit check**: if `quest-data.json` on disk no longer matches the hash main last read or wrote (Claude Code, a git pull, a hand edit), main copies it to `quest-data.external-<stamp>.json` before writing and returns the name for a toast.
3. **Daily backup**: before the first write of a game day (named by the incoming `lastProcessedDay` + 1, which is today while the app is ready), main copies the existing file to `backups/quest-data-YYYY-MM-DD.json` and keeps the newest 14.
4. **Generated files**: main renders `Records.md` and the current month's file (the month of `lastProcessedDay` + 1; an earlier month is written only in the month end case of 0006) and writes each only if its content hash differs from the last one written. Before writing, a file whose disk hash differs from the stored hash (or that exists with no stored hash) counts as edited outside the app: `Records.md` is copied to `.backup/` first; a month file is copied to `Daily logs/.backup/` and marked `detached` instead of written (0006). A missing file is simply written fresh.
5. **Data file**: main sets the new `monthFiles` and `recordsFile` into the data and writes `quest-data.json`.

Every write is atomic: write a temp file, `FileHandle.sync()` it, close it, then rename it over the target, retried 3 times 100 ms apart if Windows or Obsidian holds a lock.

## Design system

- **Design source**: the approved canvas, page "Sidebar app · 5 screens": https://claude.ai/artifact/DVs1QJv6bkehf3nDXwFAck (artboards `#artboard-CampHome`, `#artboard-Habits`, `#artboard-QuestBoard`, `#artboard-Records`, `#artboard-DailyLog`). Match its layout, copy and states; pixel details are for `/develop` to judge.
- **Colors**: page `#f4e9d4`, panel `#fbf4e4`, card and input `#fffaf0`, ink `#2a1b14`, muted text `#6b5442`, soft border `#d9c7a5`, sidebar `#2a1b14` with the active item `#f4e9d4`, primary button `#b8461f` with `#fffaf0` text, XP gold `#e8b04a` (text on light `#8a5a12`), skill teal `#2f7d8a` (chip `#d8ecef`, chip text `#1f5862`), done green `#4f7a2e` (light `#eef3e2`), missed day `#e7dcc4`. All text pairs above meet 4.5:1 contrast.
- **Type**: Silkscreen for headings, labels and numbers; Pixelify Sans for body text; both bundled from their open font license files.
- **Sprites** (`docs/design/sprites/`): `hero-idle.png` (8 frames of 32x36), `hero-walk.png` (4 frames), `orb.png` (4 frames of 12x12), `campfire.png` (4 frames of 16x16), `camp.png` (400x100 scene), `platform.png` (60x18). Draw at whole number scales only (2x in the sidebar, 3x in the camp) with `image-rendering: pixelated`, animate with CSS `steps()`, and stop all animation when Windows asks for reduced motion.
- **Shared components**: Sidebar (character card and nav), XP bar, StatCard, Chip, Button (primary, secondary, gold), Toast, LevelUp overlay, ConfirmDialog, QuestCompleteDialog, DayReviewDialog, SettingsDialog, SkillPicker. In an edit form, SkillPicker also offers the item's current skill when it is archived, labelled "(archived)", so saving never clears it silently. While a dialog is open, everything behind it is `inert` (out of reach of mouse and keyboard), and the Day review and its summary sit above any other dialog. Every control is a real button, link or input with a label; targets are at least 40 px; icon only buttons carry an `aria-label`.

## Security model

One local user, no accounts and no login. Data stays in the chosen folder; the only outbound requests are YouTube oEmbed lookups and thumbnail images. Your daily logs hold personal reflections; they are as private as the `Habit-System` repo that holds them (see Follow-up). No secrets exist in v1.

## Build order

Tracer Bullet (assumed; no build approach is recorded yet): first one thin path through every layer, then each part in full. Each child spec holds its own build plan.

1. **Thin thread**: 0001 tasks 1 to 5: scaffold, guards, window and sidebar with five placeholder screens, data load and save, then add a habit, tick it and watch the sidebar XP change and survive a restart.
2. **Foundation complete**: the rest of 0001 (backups, recovery, settings, rollover, Day review, penalties, rest days), with the shared rules covered by Vitest.
3. 0003 Habits.
4. 0002 Camp (adds skill management, which later screens use in their pickers).
5. 0004 Quest board.
6. 0005 Records and resume.
7. 0006 Daily log.
8. Packaging: 0001's last task (the NSIS installer).

## Consequences

**Positive**:
- Zero running cost, works offline, nothing to host.
- Your data is plain JSON and Markdown in the vault: Obsidian, your kb search and Claude Code read it directly.
- One validated file with atomic writes and daily backups is easy to reason about and to recover.
- The app can later be split into its own repo as a portfolio piece that shows Electron, React, TypeScript and tested business rules.

**Negative / tradeoffs**:
- Electron is heavy: roughly a 100 MB installer and 150 to 250 MB of memory while open.
- The unsigned installer triggers a Windows SmartScreen warning on install.
- The whole JSON file is rewritten on every save; fine at this size, worth revisiting past about 5 MB.
- Code inside the vault needs guards; Obsidian will list `node_modules` until you exclude it in Obsidian's settings.
- Generated Markdown files can be edited in Obsidian, so the app needs conflict handling (0006) instead of writing blindly.
- The packaged app cannot know your vault path, so the installed version asks for the data folder once.
- Strict rules (every habit for the streak, penalties with no day cap) can feel harsh after a bad week.

**Neutral**:
- New concepts for you: the main, preload and renderer split, and IPC.
- Future schema changes go through `schemaVersion` migrations.
- Windows only; macOS can come later without a rewrite.

## Follow-up

- [ ] Run `/audit` after the scaffold to create root `AGENTS.md` (stack, the Electron security checklist, "rules are pure functions with tests") with an `## Agent skills` section. Project wide skills: `electron-dev`, `typescript-advanced-types`, `tailwind-4-docs`, `vercel-composition-patterns`, `vitest`. Area skills: `zustand` in `src/renderer/store/AGENTS.md`; `playwright-cli` and `webapp-testing` in `tests/e2e/AGENTS.md` once end to end tests exist.
- [ ] The dnd-kit skill you picked could not be installed (its GitHub repo `atman-33/skills` is not reachable). The other candidate, `agents-inc/skills@web-dnd-dnd-kit`, has 67 installs and is unvetted; install it only after reading it.
- [ ] MCP servers were skipped for now. If you later want the agent to click through the running app during `/check verify`, the candidates were `electron-mcp-server`, `robertn702/playwright-mcp-electron` and `fracalo/electron-playwright-mcp` (all community built, and they need the app started with remote debugging).
- [ ] Add `AI Engineer Apps/ai-engineer-quest/node_modules`, `out` and `dist` to Obsidian's Settings, Files and links, Excluded files.
- [ ] `Quest data/` (your journal and moods) is committed to `Habit-System`. Check that the GitHub repo is private. If it ever goes public, stop committing `Quest data/` and remember that older commits still hold it.
- [ ] Optional: also ignore `Quest data/quest-data.lock` in `AI Engineer Apps/.gitignore`, so a lock file left by a running app is never committed.
- [ ] After four weeks of real use, review the strict rules (every habit for the streak, penalties, no day cap) against how motivated you feel.
- [ ] Add Playwright end to end smoke tests (start the app, add a habit, complete a quest, save a log) once the screens exist.
- [ ] A code signing certificate only if you ever share the installer with others.
- [ ] Optional: run `/scope` to enroll the six child specs as scope features so `/develop` can track progress.

## Rationale

Reasoning, options weighed and the full decision log: see [rationale.md](rationale.md).
