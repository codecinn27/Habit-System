# Scope: AI Engineer Quest

A Windows desktop app that turns learning AI engineering into a pixel art game: daily habits, a quest board for videos and projects, records you can turn into a resume, and a nightly self review. Built for one player: you.

**Build approach:** Tracer Bullet (one thin path through every layer first, then fill out each part).
**Workflow:** Beta (after `/develop`: `/check verify`, then `/test`). The project default level of rigor. Any feature can carry its own tag (for example `· GA`) to do more or less.
**Architecture:** [spec 0001](../specs/0001-ai-engineer-quest-architecture/index.md), Accepted. Stack, data model, game rules and IPC are fixed there for every feature below.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit. You decide when a feature is `done`._

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| 1 | App shell and data | Foundation | done |
| 2 | Coding standards and AGENTS.md | Foundation | done |
| 3 | Habits | Slice 1 | done |
| 4 | Camp | Slice 2 | in-progress |
| 5 | Quest board | Slice 3 | in-progress |
| 6 | Records and resume | Slice 4 | in-progress |
| 7 | Daily log | Slice 5 | in-progress |

## Foundations

### 1. App shell and data · done
The Electron window, the sidebar with your character and level, safe saving to the vault, backups, settings, and the 4am day engine with the Day review and penalties. Starts with the thin path through every layer.
**Done when:** you can add a habit, tick it, see the XP in the sidebar, restart, and find it all saved; missed days settle through the Day review; the Windows installer works.
- [x] Design it (spec): `/architect app shell and data`
- [x] Build it: `/develop app shell and data`
   - [x] Thin thread: scaffold, git guards, secure window, data load and save, sidebar, add and tick a habit end to end (AC-1 to AC-4, AC-8, AC-9, AC-12, AC-15, AC-18, AC-20, AC-21)
   - [x] Shared rules with tests, plus the day engine and the Day review (AC-7, AC-10, AC-11)
   - [x] Safety: daily backups, recovery, save failure handling (AC-5, AC-6, AC-19)
   - [x] Settings, window size, first run folder, reduced motion (AC-1, AC-13, AC-14, AC-16)
   - [x] Windows installer (AC-17)
- [x] Verify it: `/check verify app shell and data`
- [x] Test it: `/test app shell and data`
Spec [0001.1](../specs/0001-ai-engineer-quest-architecture/0001-app-shell-and-data.md) · code in `AI Engineer Apps/ai-engineer-quest/`

### 2. Coding standards and AGENTS.md · done · from spec 0001
Capture the real stack, the Electron security checklist and the installed agent skills in root `AGENTS.md`, once the scaffold exists.
**Done when:** root `AGENTS.md` reflects the scaffolded project and lists the 8 installed skills, with area skills in nested `AGENTS.md` files.
- [x] Capture conventions and skills: `/audit`

## Slice 1: Habits

### 3. Habits · done
Habit dashboard with add, edit and delete, the 5 week grid, streaks, rest days and the perfect day bonus.
**Done when:** you can manage habits, tick today's for XP, take a rest day, and the stats and grid match the game rules.
- [x] Design it (spec): `/architect habits`
- [x] Build it: `/develop habits`
   - [x] Habit actions and the perfect day check (AC-2, AC-4 to AC-7)
   - [x] Streak, rate and grid selectors with tests (AC-1, AC-3)
   - [x] Habits screen, rest day button, edit and delete (AC-1 to AC-3, AC-5, AC-6, AC-8 to AC-11)
- [x] Verify it: `/check verify habits`
- [x] Test it: `/test habits`
Spec [0001.3](../specs/0001-ai-engineer-quest-architecture/0003-habits.md) · code in `src/renderer/src/screens/Habits.tsx`, `src/renderer/src/screens/HabitsToday.tsx`, `src/shared/rules/grids.ts`, `src/shared/rules/stats.ts`

## Slice 2: Camp

### 4. Camp · in-progress
The home screen: camp scene with your character, today's habits, the current project, skill levels, and adding, renaming and archiving skills.
**Done when:** Camp shows today at a glance and is where you manage skills; everything matches the other screens.
- [x] Design it (spec): `/architect camp`
- [ ] Build it: `/develop camp`
   - [ ] Camp scene and summary card (AC-1, AC-2, AC-9)
   - [ ] Habits and current project panels (AC-3, AC-4, AC-8)
   - [ ] Skill tiles and skill management (AC-5 to AC-8)
- [ ] Verify it: `/check verify camp`
- [ ] Test it: `/test camp`
Spec [0001.2](../specs/0001-ai-engineer-quest-architecture/0002-camp.md)

## Slice 3: Quest board

### 5. Quest board · in-progress
YouTube and project quests on a drag and drop kanban; finishing one asks what you learned and saves it as a Record.
**Done when:** you can add a video by link, drag it through the columns, complete it with your answers, and see the record and XP.
- [x] Design it (spec): `/architect quest board`
- [ ] Build it: `/develop quest board`
   - [ ] Quest actions, the YouTube link parser and the title lookup (AC-1 to AC-3, AC-6 to AC-8)
   - [ ] Board with drag and drop (AC-4, AC-5, AC-9, AC-10)
   - [ ] Quest complete dialog, edit and delete (AC-6, AC-8)
- [ ] Verify it: `/check verify quest board`
- [ ] Test it: `/test quest board`
Spec [0001.4](../specs/0001-ai-engineer-quest-architecture/0004-quest-board.md)

## Slice 4: Records and resume

### 6. Records and resume · in-progress
Every record in one searchable list, past work added by hand, starring, `Records.md` in the vault, and the resume prompt builder.
**Done when:** you can star your best records and copy a ready Claude prompt for resume bullets, a case study, a cover letter or LinkedIn About.
- [x] Design it (spec): `/architect records and resume`
- [x] Build it: `/develop records and resume`
   - [x] Record actions with XP corrections (AC-2, AC-4 to AC-6)
   - [x] Records screen with search and filters (AC-1 to AC-6)
   - [x] `Records.md` writer and the resume builder (AC-7 to AC-9)
- [ ] Verify it: `/check verify records and resume`
- [ ] Test it: `/test records and resume`
Spec [0001.5](../specs/0001-ai-engineer-quest-architecture/0005-records-and-resume.md) · code in `src/renderer/src/screens/Records.tsx`, `src/renderer/src/screens/ResumeBuilder.tsx`, `src/shared/rules/records.ts`, `src/shared/markdown/`

## Slice 5: Daily log

### 7. Daily log · in-progress
The nightly self review with a "Did you do it?" check on your changes, saved as one Markdown file per month in the vault, with protection for your Obsidian edits and your learning lines in the resume prompt.
**Done when:** tonight's review lands in `Daily logs/YYYY-MM.md` newest first, changes show how many nights you did them, a missed night can be backfilled, and neither an Obsidian edit nor your existing data is ever lost.
- [x] Design it (spec): `/architect daily log`
- [ ] Build it: `/develop daily log`
   - [ ] Data upgrade, then tonight's review saved to the month file (AC-1 to AC-3, AC-9, AC-17, AC-18)
   - [ ] Changes: nightly check, add directly, counts (AC-5, AC-6, AC-11 to AC-13)
   - [ ] Day list: edit, backfill, delete, month end (AC-4, AC-10, AC-14, AC-15)
   - [ ] Obsidian edit protection, month files and preview (AC-7, AC-8)
   - [ ] Daily learning in the resume builder (AC-16)
- [ ] Verify it: `/check verify daily log`
- [ ] Test it: `/test daily log`
Spec [0001.6](../specs/0001-ai-engineer-quest-architecture/0006-daily-log.md)

## Deferred
Out of scope for this build pass, kept so the plan stays honest.
- **End to end smoke tests** (Playwright): start the app, add a habit, complete a quest, save a log · from spec 0001
- **Agent drives the running app** (an Electron MCP server for `/check verify`) · from spec 0001
- **Code signing** for sharing the installer with others · from spec 0001
- **Reminders** (Windows notifications from the tray): none in v1
- **Claude API inside the app**: v1 copies the prompt instead
- **macOS build**: Windows only in v1

## Legend

**The decision box.** Every feature carries exactly one, the sub task whose label ends with `(spec)`. Skills find it by that `(spec)` suffix. Every other box is an execution box.

**Feature lifecycle**:

| State | Set by | The feature shows |
|---|---|---|
| `planned` | `/scope` | one entry box |
| `in-progress` (designed) | `/architect` at spec capture | `Design it` ticked; spec linked; `Build it` with 2 to 5 milestones; `Verify it` and `Test it` (Beta) |
| `in-progress` (building) | `/develop` | milestones tick one by one; code pointer filled |
| `in-progress` (verified) | `/check verify` | `Build it` and milestones ticked; `Verify it` ticked |
| `done` | you, when you decide it is; `/sync` reconciles | the boxes you ran ticked; for Beta, after `/test` is the suggested point to call it done |

- **Next step** = the first unticked box.
- **Atomic build tasks live in each spec's `## Build plan`**, not here; the scope carries only the milestone rollup.
- **Status** `planned` → `in-progress` → `done`, plus `dropped` (de-scoped, kept for history).
- **Workflow tier tag** beside a heading (for example `· GA`) changes one feature's rigor; no tag inherits Beta.
- **Pointer line** (`Spec <n> · code in <path>`): the spec link added by `/architect`, the code path by `/develop`.
