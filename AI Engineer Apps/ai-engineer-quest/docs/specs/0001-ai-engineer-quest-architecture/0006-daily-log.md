# 0001.6 Daily log and self review

**Date**: 2026-12-06
Part of [0001 AI Engineer Quest architecture](index.md). Design: canvas artboard `#artboard-DailyLog`.

## Summary

Each night you write a short self review: mood, energy, what went well, what didn't, and one change for tomorrow. The app saves it into one Markdown file per month (`Daily logs/2026-12.md`) in your vault, newest day first, so you can read it in Obsidian and your kb search can find it. Each "change for tomorrow" also joins a "Changes I'm adapting" list at the top of the month's file, where you mark it Kept or Dropped as you see whether it sticks. If you edit a month file in Obsidian, the app protects your edits instead of overwriting them.

## Requirements

**User stories**:
- As the player, I want a quick nightly review so that I reflect every day without it feeling like homework.
- As the player, I want my reviews saved as one Markdown file per month in my vault so that I can read and search them outside the app.
- As the player, I want to track the small changes I try so that I can see which ones actually stick.

**Acceptance criteria**:
- **AC-1**: The "Tonight's review" form is for the day it was started on (today's game day when opened); if 4am passes while you write, the draft keeps its day and Save writes it to that day. It shows a "Filled in from today" line (habits done / required, and quests finished today), mood 1 to 5 (hearts) and energy 1 to 5 (bolts), both optional (click the chosen one again to clear it), "What went well?", "What didn't go well?" and "One change for tomorrow". Save needs at least one of the three text fields.
- **AC-2**: The first save for a day gives +15 XP, once per day; later edits give nothing.
- **AC-3**: Saving updates the current month's file, `Daily logs/YYYY-MM.md`, in the format below: the title, "Changes I'm adapting", then the entries, newest first. Only the current month's file is ever written.
- **AC-4**: Any day in the current calendar month that has an entry can be opened from a day list and edited; entries from earlier months are read only.
- **AC-5**: The first save of an entry with a "change for tomorrow" creates a Change (status Trying, since that day). Editing that text later updates the same Change, adding it on a later edit creates it then, and clearing it deletes the Change. The "Changes I'm adapting" list shows every change with a status button that cycles Trying, Kept, Dropped, then Trying again; Kept shows as `[x]` in the file.
- **AC-6**: The current month's file lists changes started this month, earlier changes still Trying, and earlier changes whose status changed this month (by `statusDay`). The app never rewrites files of earlier months.
- **AC-7**: The month files list shows every month that has entries (`YYYY-MM.md` with its entry count). Selecting an earlier month shows that file as it is on disk. The current month's preview updates as you type, with today's unsaved entry marked "(draft)".
- **AC-8**: Before writing the month file, main compares the file on disk with the hash of what it last wrote. If they differ, or the file exists with no stored hash (you edited or created it in Obsidian), main saves your version as `Daily logs/.backup/YYYY-MM.edited-YYYYMMDD-HHmm.md`, writes nothing, and marks the month detached at once. A banner on the Daily log screen then asks: "Keep my edited file" (the app keeps not writing that month) or "Write the app's version" (written on the next save). A missing file is simply written fresh.
- **AC-9**: An entry's habits and quests line is captured at its first save and refreshed by edits made the same day; edits on later days keep the original line. The quests part reads `Finished "A", "B"` or "none"; the habits part shows "-" when no habits were required that day.
- **AC-10**: Entries in the current month can be deleted, with a confirm step. Deleting removes the entry and its Change; the day's +15 XP stays, so saving that day again gives no more XP.

## Decision

The JSON file is the source of truth for logs and changes; the month file is a generated mirror written by main, with a hash check that protects edits you make in Obsidian. The file text comes from one pure function, `renderMonthMd`, used for both the live preview and the saved file.

**Implementation skills**: `vitest` (`.claude/skills/vitest/`) · `zustand` (`.claude/skills/zustand/`)

## Feature design

**Data model sketch**: `dailyLogs`, `changes` and `monthFiles` from [index.md](index.md).

**Month file format** (newest first; an empty mood or energy shows `-`, empty text shows `-`):

```markdown
# Daily log · December 2026

## Changes I'm adapting
- [x] Code 30 minutes right after dinner (since Dec 1, kept)
- [ ] Phone stays in another room while studying (since Dec 3)
- [ ] Study on the train (since Dec 2, dropped)

## 2026-12-06 · Sun
Mood 4/5 · Energy 3/5 · Habits 4/5
Quests: Finished "RAG chatbot over company PDFs"
**Went well:** Got sources showing under every answer.
**Didn't go well:** Skipped exercise again.
**Change for tomorrow:** Phone stays in another room while studying
```

**State transitions**: an entry is draft (typed, unsaved, tied to its day) → saved (+15 XP the first time) → edited or deleted (current month only) → frozen (once its month ends). A change goes trying → kept → dropped → trying. A month file is in sync, or detached (edited outside the app, kept by you) until you choose to write the app's version.

**Interface surface**: `window.quest.readMonthFile(month)` and `resolveMonthConflict(month, choice)` from index.md; month files are written by main during `saveData`, and conflicts come back in its result. Store actions: `saveLogEntry(day, fields)`, `deleteLogEntry(day)`, `cycleChange(id)`, `selectLogMonth(month)`.

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Form | the day | the day stored with the draft when it was started |
| Form | "Filled in from today" | required habits done / total today; records with `source = 'quest'` dated today |
| Save | month file name | the entry's day, `YYYY-MM` |
| Save | XP | +15 only if no `log` XP event exists for that day |
| Save | Change | created from `change` on the first save; `sinceDay` = the entry's day |
| Month list | months and counts | months present in `dailyLogs`, counted |
| Preview | current month text | `renderMonthMd(data, draft)` |
| Preview | earlier month text | `readMonthFile(month)`, read from disk |
| Conflict check | the last written hash | `monthFiles[month].hash` (set by main only) |
| Month file | each change's line | `status`, `sinceDay` and `statusDay` |

**Key invariants**:
- One entry per day; at most one `log` XP event per day.
- The app writes only the current month's file, and never a detached one.
- Your edited version is always copied to `.backup` before anything overwrites it.

**Security model**: no network. Your reflections stay in the vault (see the vault privacy note in index.md).

**Configuration required**: none.

**Critical test scenarios**:
- Happy path: write tonight's review with a change, Save: +15 XP, the file shows the entry at the top, and the change is listed as Trying, verifies **AC-1**, **AC-2**, **AC-3**, **AC-5**.
- Edit the same day: no extra XP, the file is updated, verifies **AC-2**, **AC-4**.
- Obsidian edit: change `2026-12.md` by hand, then save in the app: the `.backup` copy exists, the month is detached at once, and the banner offers "Keep my edited file" or "Write the app's version", verifies **AC-8**.
- New month: on Jan 1 a new `2027-01.md` starts, December is read only, and its Trying changes carry over into January's list, verifies **AC-4**, **AC-6**.
- Draft preview: typing shows "(draft)" at the top of the preview without saving anything, verifies **AC-7**.

## Build plan

1. Store actions: `saveLogEntry` (the draft's own day, validation, +15 XP once, snapshot rules, Change create, update and delete), `deleteLogEntry`, `cycleChange` (sets `statusDay`), the current month edit rule, satisfies **AC-1**, **AC-2**, **AC-4**, **AC-5**, **AC-9**, **AC-10**
2. `renderMonthMd` in `src/shared/markdown` with Vitest tests: format, newest first, the changes rules, the draft, satisfies **AC-3**, **AC-6**, **AC-7**
3. Main: write only the current month's file during `saveData`, with the hash check, the `.backup` copy, marking detached at once, conflicts in the save result, `resolveMonthConflict`, and the banner, satisfies **AC-3**, **AC-6**, **AC-8**
4. Daily log screen: the form with mood and energy, the month's day list, the month files list, the changes list, the live preview, satisfies **AC-1**, **AC-4**, **AC-5**, **AC-7**

## Consequences

- The month file is a mirror: edits you keep in Obsidian are not read back into the app, so the app's data and the file can differ until you write the app's version.
- Freezing past months keeps them honest, like a real journal, but a typo from last month stays.

## Rationale

Keeping JSON as the source and Markdown as a mirror avoids parsing your free text back into data, which is fragile. The hash check plus the `.backup` copy means an Obsidian edit is never lost, whichever version you choose.
