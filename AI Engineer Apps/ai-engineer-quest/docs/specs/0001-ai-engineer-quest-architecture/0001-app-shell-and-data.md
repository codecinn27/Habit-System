# 0001.1 App shell, data and day engine

**Date**: 2026-12-06
Part of [0001 AI Engineer Quest architecture](index.md). Uses the data model, game rules and IPC surface defined there.

## Summary

This is the foundation every screen sits on: the Electron window, the sidebar with your animated character and level, saving your data safely to `quest-data.json` in the vault, daily backups, settings, and the "day engine" that starts a new day at 4am. When you come back after missed days, a Day review dialog lets you mark rest days or habits you did but forgot to tick, and only then applies the XP penalties. Nothing here is a screen of its own, but every screen depends on it.

## Requirements

**User stories**:
- As the player, I want every change saved to my vault automatically so that I never lose progress and Obsidian and Claude can read it.
- As the player, I want my character, level, XP and streak visible on every screen so that progress always feels present.
- As the player, I want a day to end at 4am and missed days handled honestly so that late nights count and penalties are fair.
- As the player, I want my data recoverable if something goes wrong so that one bad save never costs me months of history.

**Acceptance criteria**:
- **AC-1**: On first run with no config, a dev build uses `<project folder>/../Quest data` as the data folder (created if missing); a packaged build first shows a one time "Choose your data folder" screen (folder picker, suggested `Documents/AI Engineer Quest`). The choice is saved to `config.json`. Folders are created only on this first run: if the configured folder is missing at a later launch (vault renamed, drive offline), the app shows the Choose your data folder screen with "Data folder not found" instead of starting empty.
- **AC-2**: A new data folder gets a fresh `quest-data.json` (schemaVersion 1, `dayResetHour` 4, `resumeOutput` 'bullets', no skills, habits, quests, records or logs, `lastProcessedDay` set to yesterday's game day), so the first launch never shows a Day review.
- **AC-3**: Every change is saved no later than 1 second after the first unsaved change, even while you keep typing, and closing the window saves pending changes before exit; after a restart, everything shows exactly as it was.
- **AC-4**: Saves are atomic (write a temp file, force it to disk, then rename): if the app crashes or loses power during a save, `quest-data.json` is the last complete version, never an empty file. Saves are queued and never overlap.
- **AC-5**: Before the first save of each game day, the existing `quest-data.json` is copied to `backups/quest-data-YYYY-MM-DD.json`; only the newest 14 backups are kept. Settings has "Restore a backup", which copies the current file aside before loading the chosen one.
- **AC-6**: If `quest-data.json` can't be read, fails validation, or is missing while backups exist, the app never overwrites it. A recovery dialog lists the backups (newest first) plus "Start fresh". Restoring a backup or starting fresh first copies the broken file (if any) to `quest-data.broken-YYYYMMDD-HHmm.json`. "Quit" leaves every file untouched.
- **AC-7**: The game day follows the reset hour (default 4): an action at 03:59 on Dec 7 counts for Dec 6, and at 04:00 it counts for Dec 7. "Today" changes only in the rollover check, which runs every minute, when the window gains focus, and at the start of every action, so no action lands on a day the screen isn't showing. If the clock moves backwards, today never goes behind `lastProcessedDay` + 1.
- **AC-8**: Every screen shows the sidebar: the animated character (idle loop, plus a short hop on any XP gain), LV, rank title, XP bar with "into / need XP", the overall streak with a flame, today's date (for example "Sun, Dec 6"), a Settings button, and links to Camp, Habits, Quest board, Records and Daily log with the current one highlighted. The app opens on Camp.
- **AC-9**: Level, rank and the XP bar always match the game rules in [index.md](index.md). A positive event that crosses into a new level shows the LEVEL UP overlay for 3 seconds and a toast. Every XP change outside the Day review shows a toast such as "+30 XP · Code for 30 minutes"; the Day review shows only its summary. Any level drop shows a plain "Level adjusted to N" toast.
- **AC-10**: When unprocessed past days exist (at launch, or when the game day changes while the app is open), a Day review dialog opens on top of the current screen, which stays open underneath (forms and drafts are kept). It shows the date range and lists each day, oldest first, with its missed habits. Each habit has an "I did it" toggle and each day a "Rest day" toggle (only while that month has allowance left; shows how many remain). Toggles can be undone and change nothing until Apply. Apply commits them in one step, settles the days in order, and shows one summary with XP gained and lost listed separately (for example "3 days settled · +20 XP from forgotten ticks · −45 XP penalties · 1 rest day used"). "Quit" closes the app and settles nothing. The screens can't be used until Apply. Days with nothing missed are settled without asking.
- **AC-11**: Penalties match the game rules exactly: `floor(habit XP / 2)` per missed required habit, added up into one penalty event per day and capped as a whole by the level floor, nothing on rest days, total XP never below the start of the current level, skill XP never reduced, every missed day counted with no cap.
- **AC-12**: Only one copy of the app runs; launching it again focuses the open window.
- **AC-13**: The window reopens at its last size and position (minimum 1100x700); if that position is off screen, it opens centered on the main display.
- **AC-14**: The Settings dialog shows the data folder with "Open folder" and "Change". Change saves pending changes, then picks a folder: an empty folder offers "Move my data" (copies every file, then switches); a folder that already holds `quest-data.json` offers only "Use the data in that folder". After switching, the app loads the new folder from the start (loading, then the Day review if needed). Settings also sets the day reset hour (0 to 23, applied at the next rollover check, with a warning when it would end today right away), offers "Restore a backup", and shows the app version.
- **AC-15**: The UI can reach the system only through the `window.quest` functions. Main validates every argument and rejects bad ones (the UI shows an error toast). Links open in the default browser and only for `http` or `https`.
- **AC-16**: When Windows animations are turned off (`prefers-reduced-motion`), sprites show a still frame and celebrations don't animate.
- **AC-17**: `npm run build:win` produces an NSIS installer that installs and starts the app on Windows 11 and saves to the chosen data folder.
- **AC-18**: The app is part of the `Habit-System` git repo, with no repo of its own. The app's `.gitignore` ignores `node_modules/`, `out/`, `dist/` and `release/`; `AI Engineer Apps/.gitignore` ignores `Quest data/backups/`. `Quest data/quest-data.json` is committed.
- **AC-19**: If a save fails (disk full, permission, a locked file), the UI shows a lasting warning ("Not saved: <reason>. Retrying"), keeps all changes in memory, retries every 10 seconds, and clears the warning after a successful save. If main rejects the data as invalid, it keeps the payload as `quest-data.rejected-<stamp>.json`, does not retry, and the warning says so. Closing the window while changes are unsaved asks "Retry" or "Quit without saving".
- **AC-20**: While the app runs it holds `quest-data.lock` (with its process id) in the data folder; a second copy pointed at the same folder (for example the dev build and the installed app) says "Already open in another copy" and quits. A lock left by a process that no longer runs is taken over.
- **AC-21**: If `quest-data.json` changed on disk since the app last read or wrote it (Claude Code, a git pull, a hand edit), the next save first copies the disk version to `quest-data.external-<stamp>.json` and shows a toast naming it.

## Decision

Main owns all file work and settles nothing about game rules; the renderer owns state and applies the rules from `src/shared`; the startup sequence is a small state machine so no screen ever sees half loaded data.

**Implementation skills**: `electron-dev` (`.claude/skills/electron-dev/`) · `zustand` (`.claude/skills/zustand/`) · `vitest` (`.claude/skills/vitest/`) · `tailwind-4-docs` (`.claude/skills/tailwind-4-docs/`)

## Feature design

**Data model sketch**: `QuestData` as defined in [index.md](index.md), plus `config.json` in app data: `{ dataFolder: string, window: { x, y, width, height, maximized } }`.

**State transitions** (app startup, held in the store as `phase`):
`booting` → `needsFolder` (first run, or the folder is missing) → `loading` → `broken` (recovery dialog) or `ready`. On reaching `ready`, and whenever the rollover check finds unprocessed days, the store opens `review`: the Day review dialog sits on top of the mounted screens and blocks input until Apply (or Quit). Screens render from `ready` on, and the review never unmounts them.

**Interface surface**: the `window.quest` functions in [index.md](index.md), plus these UI surfaces: Sidebar, Toast stack, LevelUp overlay, Day review dialog, Recovery dialog, Settings dialog, Choose folder screen, Save warning bar.

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Any | today (game day) | the store's `today`, set by the rollover check from the system clock and `settings.dayResetHour`, floored by `settings.lastProcessedDay` + 1 |
| Startup | data folder | `config.json`; first run: dev default path or the user's pick |
| Sidebar | LV, rank, XP bar, into / need | derived from the sum of `xpEvents.amount` and the level formula |
| Sidebar | overall streak | derived from `habits` (`startDay`, `deletedDay`, `doneDays`) and `restDays` |
| Sidebar | date label | today's game day formatted with `Intl.DateTimeFormat` (local) |
| Day review | days to settle | from `settings.lastProcessedDay` + 1 up to today − 1 |
| Day review | missed habits per day | required habits for that day (rules) minus `doneDays` |
| Day review | rest days left in a month | 2 minus the count of `restDays` in that month |
| Day review | date range | the first and last unprocessed day |
| Day review | penalty applied | the sum of `floor(habit.xp / 2)` over that day's missed habits, capped by total XP minus the current level's start |
| Save | backup file name | the incoming `lastProcessedDay` + 1 (today while the app is ready) |
| Save | side copy names | local timestamp (`external`, `rejected`, `broken`) |
| Startup | lock owner | the process id in `quest-data.lock` |
| Settings | app version | `app.getVersion()` (from `package.json`) |
| Toasts | message text | event kind plus the habit name, quest title or record title |

**Key invariants**:
- On disk, `quest-data.json` is always a complete, valid version (atomic writes forced to disk; queue; validation before write).
- Only one process writes a data folder at a time (`quest-data.lock`).
- Each past day is settled exactly once; after settlement `lastProcessedDay` < today.
- Total XP ≥ 0; a penalty never takes total XP below the current level's start.
- At most 2 rest days per calendar month.
- Main accepts only validated inputs and never a file path chosen by the UI (backup names are checked against the folder listing).

**Security model**: single local user; context isolation, sandbox, no Node in the UI, the CSP from index.md, only `window.quest` exposed.

**Configuration required**: none (no environment variables or secrets).

**Critical test scenarios**:
- Happy path: first run in dev, add a habit, tick it, restart: same XP, same tick, verifies **AC-2**, **AC-3**, **AC-8**.
- Day boundary: actions at 03:59 and 04:00 land on different game days, verifies **AC-7**.
- Level floor: at exactly the level start, a missed 30 XP habit costs 0; 10 XP into the level, it costs 10, verifies **AC-11**.
- Rest day limit: a third rest day in one month is refused in the Day review, verifies **AC-10**.
- Crash mid save: kill the process during a write; the previous file is intact, verifies **AC-4**.
- Broken file: invalid JSON leads to the recovery dialog, and nothing is overwritten before a choice, verifies **AC-6**.
- Clock moved back two days: no day is settled twice, verifies **AC-7**.
- Second launch focuses the first window, verifies **AC-12**.
- Two copies (dev build and installed app) on one folder: the second quits with the message, verifies **AC-20**.
- External edit: change `quest-data.json` by hand while the app runs; the next save keeps a `quest-data.external-*` copy, verifies **AC-21**.
- Rollover at 04:00 with a Daily log draft open: the Day review opens on top, and the draft is still there afterwards, verifies **AC-10**.

## Build plan

Tasks 1 to 5 are the thin thread through every layer (see Build order in index.md).

1. [x] Scaffold `ai-engineer-quest` from the electron-vite React TypeScript template; add Tailwind v4, Zustand, zod, @dnd-kit, electron-log, Vitest; write the app `.gitignore` and the data guard `AI Engineer Apps/.gitignore`, satisfies **AC-18**
2. [x] Main window with the security settings, CSP and single instance lock; preload with `window.quest.getAppInfo`, satisfies **AC-12**, **AC-15**
3. [x] `src/shared` types and zod schema; empty data factory; main `data:load` and `data:save` with atomic writes (forced to disk before rename) and a save queue; the data folder lock; the external edit check; dev default data folder, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-4**, **AC-20**, **AC-21**
4. [x] Sidebar (sprites copied from `docs/design/sprites/`, LV, rank, XP bar, streak, date, nav), five placeholder screens, toasts and the LevelUp overlay; Zustand store with the debounced save (400 ms, 1 second maximum wait) and flush on close, satisfies **AC-3**, **AC-8**, **AC-9**
5. [x] Thin thread: add a habit and tick it today on the Habits placeholder using the shared rules; the sidebar updates and the change survives a restart, satisfies **AC-3**, **AC-9**
6. [x] `src/shared/rules` with Vitest tests: game day, levels and ranks, totals, required habits, perfect day, streaks, penalties with the level floor, rest day limits, satisfies **AC-7**, **AC-11**
7. [x] Day engine: the rollover check (every minute, on focus, before every action) owning `today`; the startup state machine; the Day review overlay with toggles, date range, Apply and Quit; settlement with one penalty event per day; the summary, satisfies **AC-7**, **AC-10**, **AC-11**
8. [x] Daily backups (copied before the day's first write, keep 14), the recovery dialog with Start fresh, and Restore a backup, satisfies **AC-5**, **AC-6**
9. [x] Save failure warning with retries, the rejected payload file, and the close prompt, satisfies **AC-19**
10. [x] Settings dialog (open folder; change with `hasData`, Move or Use existing, then reload; reset hour with its warning; Restore a backup; version) and window bounds saved in `config.json`, satisfies **AC-13**, **AC-14**
11. [x] The Choose your data folder screen for the packaged first run and for "Data folder not found", satisfies **AC-1**
12. [x] Reduced motion: still sprites and no animated celebrations, satisfies **AC-16**
13. [x] electron-builder config for an NSIS installer and the `build:win` script, satisfies **AC-17**

## Consequences

- Every screen can assume `phase === 'ready'` and valid data; none handles loading or recovery itself.
- The renderer holds the only live copy of the data; a renderer crash can lose at most the last 400 ms of changes.
- Day review blocks the app until you answer it, by design: penalties never land silently.

## Rationale

The day engine lives in the renderer because settlement needs your answers (rest days, forgotten ticks) before it can run; main stays a simple, testable file service. Atomic writes plus daily backups give a single JSON file the safety a database would normally provide, at this data size.
