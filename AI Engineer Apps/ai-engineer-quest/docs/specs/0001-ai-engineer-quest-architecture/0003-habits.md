# 0001.3 Habits

**Date**: 2026-12-06
Part of [0001 AI Engineer Quest architecture](index.md). Design: [habit grids mockup](https://claude.ai/artifact/XzkF4JbmpDBdC8CNWdJLWc) (Today, Week, Month, Year, No habits yet). Its Today tab follows the original canvas artboard `#artboard-Habits`.

**Updated 2026-12-08**: four tabs combined with the original 5 week design. The Today layout is waiting for your approval before the build.

## Summary

The Habits screen has four tabs: Today, Week, Month and Year. Today is your daily routine dashboard: how many habits are done today, perfect days this month, your 30 day rate and longest streak, plus one row per habit with its last 5 weeks as a small grid. You can add, edit and delete habits, tick today's ones for XP, and take a rest day when you're sick or traveling. The strict rules you chose (every habit for the streak, penalties for misses) are enforced by the shared day engine; this screen shows them clearly.

## Requirements

**User stories**:
- As the player, I want to see every habit's recent history and streak at a glance so that I notice what's slipping.
- As the player, I want to add, edit and delete habits so that my routine can change as I grow.
- As the player, I want rest days so that being sick doesn't wreck my streak or XP.

**Acceptance criteria**:

AC-1 to AC-3 describe the Today tab.

- **AC-1**: A stats row shows TODAY (done / required, plus "N left before 4am" using the reset hour), PERFECT DAYS (this calendar month, counting today once it is perfect), 30 DAY RATE (the average of each habit's 30 day rate, skipping habits that are still "new"; "new" when all of them are) and LONGEST STREAK (the highest current habit streak, in days). The line under TODAY reads "rest day, nothing is due" on a rest day, "add a habit to start" with no habits, "starts tomorrow" when no habit is required yet, and "all done for today" when every required habit is done.
- **AC-2**: The add form takes a name (1 to 60 characters, unique among active habits ignoring case), XP per check (10, 15, 20 or 30; default 15) and an optional skill (active skills, or None). Enter or "Add habit" saves it. The new habit appears at the bottom with a "starts tomorrow" tag and can already be ticked today for XP.
- **AC-3**: Each habit row shows a large today button, the name, "+N XP per check", the skill chip if linked, the last 35 days as squares (oldest on the left: done, missed, rest day, before the habit started, and today outlined), current streak, best streak, and 30 day rate ("new" when it has no required days yet). A tick on the creation day shows as done in the grid but counts toward no streak or rate. Each row ends with an edit button and a delete button. The progress bar card the current Today tab shows is removed (the TODAY stat card replaces it).
- **AC-4**: Ticking today adds the habit's XP (and the same skill XP if linked) with a toast; unticking it the same day removes that XP. Past days can't be changed here, only in the Day review (0001).
- **AC-5**: Edit (pencil button) changes the name (same rules), XP or skill. Changes apply from today; past XP events stay as they were.
- **AC-6**: Delete asks inline ("Delete? Yes / No"). Yes takes effect tomorrow: today the row stays, tagged "removed after today", and still counts toward today; from tomorrow it is gone from every list and no longer required. The tagged row loses its delete button (there is no undo) and keeps its edit button. Past days, past streaks and XP history are not changed.
- **AC-7**: When every required habit is done today, +50 XP is added once with a "Perfect day!" toast; unticking any of them the same day takes the bonus back. A rest day is never a perfect day.
- **AC-8**: A "Rest day today" button sits on the Today tab only, at the top right of the habit list, with "N of 2 left this month" beside it. While resting it reads "Undo rest day". It is hidden when there are no habits. Marking today as a rest day pauses streaks, skips today's penalties, and takes back today's +50 if it was given. It can be undone until the day is settled, and the button is disabled when none are left.
- **AC-9**: Each tab has its own legend directly under its content. Today: done, missed, rest day, before it started, today. Week, Month and Year keep the legend and percentage note they show now. No legend when there are no habits. Each Today row's grid has an accessible summary (for example "Last 5 weeks: 24 of 30 required days done").
- **AC-10**: With no habits, the message sits where the list or grid would be. Today shows the stat cards, the add form and "No habits yet. Add your first one above." Week, Month and Year show "No habits yet. Add your first one on the Today tab."
- **AC-11**: Tabs Today (opens first), Week, Month and Year. Week, Month and Year stay as built: percentages are ticks out of required days so far in that period, rest days left out, and Week and Month keep their today tick button (same rules as AC-4).

## Decision

All habit math lives in `src/shared/rules` (pure, unit tested); the screen only renders selectors and calls store actions.

**Implementation skills**: `vitest` (`.claude/skills/vitest/`) · `zustand` (`.claude/skills/zustand/`)

## Feature design

**Data model sketch**: `habits` and `restDays` from [index.md](index.md) (`startDay`, `deletedDay` and `doneDays` drive everything here).

**State transitions** (one habit on one day): not required (before `startDay` or after `deletedDay`) · required and not done → done (tick) → not done (untick, same day only) · rest day (marked) ↔ normal (unmarked, until settled) · settled (locked after the Day review).

**Interface surface** (store actions, no new IPC): `addHabit({ name, xp, skillId })`, `editHabit(id, { name, xp, skillId })`, `deleteHabit(id)`, `toggleHabitToday(id)`, `setRestDayToday(on)`.

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Stats | done / required today | required habits per the rules; today in `doneDays` |
| Stats | "left before 4am" | required minus done; the hour from `settings.dayResetHour` |
| Stats | perfect days this month | days of the current calendar month that are perfect, per the rules |
| Stats | 30 day rate | average of per habit rates (rule in index.md) |
| Stats | longest streak | max of per habit current streaks |
| Row | grid square state | `doneDays`, `restDays`, `startDay`, `deletedDay`, today |
| Row | streak, best, rate | per habit rules in index.md |
| Rest day | left this month | 2 minus `restDays` in the current month |

**Square colors** (Today tab; Week, Month and Year keep one color per habit): done `#4f7a2e`, missed `#e7dcc4`, rest day `#8fb3c9`, before start: no fill with a dashed `#d9c7a5` border, today: a 2 px `#b8461f` outline. Done, rest and missed differ in lightness, not hue alone.

**Key invariants**:
- `doneDays` holds unique days, none before `createdDay` and none after today.
- A deleted habit stops being required the day after you delete it, and its past days still count in past streaks.
- At most one `perfect_day` event per day.

**Security model**: no new surface.

**Configuration required**: none.

**Critical test scenarios**:
- Happy path: add a habit, tick it tomorrow (it is required from then), and watch streak 1 and the grid square turn done, verifies **AC-2**, **AC-3**, **AC-4**.
- Perfect day: tick the last required habit (+50), untick it (−50 and −its XP), verifies **AC-7**.
- Delete: delete today's only unticked habit; today is still not perfect (it counts until tomorrow), and tomorrow it is gone with past days unchanged, verifies **AC-6**.
- Rest day: mark today as a rest day, then settle tomorrow: no penalties and the streak is paused, not broken, verifies **AC-8**.
- New habit: added today, not counted in today's total, tickable for XP, verifies **AC-2**.

## Build plan

1. Store actions: add, edit, soft delete and toggle today, with validation, followed by the perfect day check after every change, satisfies **AC-2**, **AC-4**, **AC-5**, **AC-6**, **AC-7**
2. Selectors in `src/shared/rules` with Vitest tests: per habit streak, best streak, 30 day rate, 35 day grid states, dashboard stats, satisfies **AC-1**, **AC-3**
3. Habits screen: replace the Today tab with the stats row, add form (with skill) and habit rows with the grid; legend and empty states; leave Week, Month and Year as they are, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-9**, **AC-10**, **AC-11**
4. Rest day button with the monthly allowance and undo, satisfies **AC-8**
5. Edit dialog and the inline delete confirm, satisfies **AC-5**, **AC-6**

**Where the code stands (2026-12-08)**: the four tabs, the grid selectors, add, tick and rest day exist. Still missing: edit and delete (rule and store action), per habit streak, best and 30 day rate, the dashboard stats, and the skill field. The add form allows 80 characters and starts at 20 XP; change it to AC-2 (60 and 15).

## Consequences

- Today uses green squares while Week, Month and Year use a color per habit, so the legend differs by tab.
- Habits are every day only (your choice): no weekday schedules, and days off need a rest day.
- With the strict streak, one missed habit resets the overall streak; per habit streaks show which habit broke it.

## Rationale

Soft delete and the "starts tomorrow" rule keep history stable: your past never changes because you edit your routine today, which matters because streaks and penalties are computed from that history.
