# 0001.6 Daily log and self review

**Date**: 2026-12-06 · **Updated**: 2026-12-08
Part of [0001 AI Engineer Quest architecture](index.md). Design: canvas artboard `#artboard-DailyLog` (the learning prompt, the nightly check, "Add a change" and the missed days are not on the artboard; match its style).

## Summary

Each night you write a short self review: mood, energy, what went well, what didn't, what you learned, and one change for tomorrow. The app also asks "Did you do it?" for each change you are trying, so Kept or Dropped rests on real nights. Entries are saved into one Markdown file per month in your vault, your edits in Obsidian are protected, and your recent learning lines can feed the resume builder. Building it changes the shape of your data file, so it starts with a safe upgrade step (a migration).

## Requirements

**User stories**:
- As the player, I want a quick nightly review so that I reflect every day without it feeling like homework.
- As the player, I want my reviews saved as one Markdown file per month in my vault so that I can read and search them outside the app.
- As the player, I want to track the small changes I try so that I can see which ones actually stick.
- As a job seeker, I want what I learned each day to feed my resume prompt.

**Acceptance criteria**:
- **AC-1**: The "Tonight's review" form is for the day it was started on (today's game day when opened); if 4am passes while you write, the draft keeps its day and Save writes it to that day. It shows a "Filled in from today" line (habits done / required, and quests finished), mood 1 to 5 (hearts) and energy 1 to 5 (bolts), "What went well?", "What didn't go well?", "What did I learn?", the "Did you do it?" list (AC-11) and "One change for tomorrow". Every field is optional, and clicking a chosen mood or energy again clears it. Save needs at least one of: mood, energy, a check answer, or one of the four text fields (spaces alone do not count). Text is saved trimmed, at most 2000 characters a field.
- **AC-2**: The first save for a day gives +15 XP when the draft was started on that same day, even if it holds only a mood. At most once per day; later edits give nothing.
- **AC-3**: Saving updates the current month's file, `Daily logs/YYYY-MM.md`, in the format below: the title, "Changes I'm adapting", then the entries, newest first. A text field left empty gets no line. The only time an earlier month is written is AC-15 (and your own choice in AC-8).
- **AC-4**: The day list shows every day of the current calendar month up to today, newest first. A day with an entry opens it for editing; a day without one opens an empty form (AC-14). Entries from earlier months are read only.
- **AC-5**: The first save of an entry with a "change for tomorrow" creates a Change (status Trying, since that day, first asked the next night). Editing that text later updates the same Change, adding it on a later edit creates it then, and clearing it follows AC-13. The "Changes I'm adapting" list shows every change with a status button that cycles Trying, Kept, Dropped, then Trying again; Kept shows as `[x]` in the file. Only you change a status.
- **AC-6**: The current month's file lists changes started this month, earlier changes still Trying, and earlier changes whose status changed this month (by `statusDay`). Each line shows "did it N of M nights" once the change has at least one answer.
- **AC-7**: The month files list shows every month that has entries or a written file (`YYYY-MM.md` with its entry count). Selecting an earlier month shows that file as it is on disk. The current month's preview updates as you type, with the unsaved entry marked "(draft)".
- **AC-8**: Before writing a month file, main compares the file on disk with the hash (a fingerprint of the text) of what it last wrote, ignoring line ending style and trailing spaces. If they differ, or the file exists with no stored hash (you edited or created it in Obsidian), main saves your version as `Daily logs/.backup/YYYY-MM.edited-YYYYMMDD-HHmm.md`, writes nothing, and marks the month detached at once. A banner on the Daily log screen then asks: "Keep my edited file" (the app keeps not writing that month) or "Write the app's version" (written at once, for any month, after the same backup copy of whatever is on disk). A detached month keeps a "Write the app's version" button after the banner is gone. A missing file is simply written fresh. Restoring a backup or upgrading the data never raises a false conflict.
- **AC-9**: An entry's habits and quests line is captured at its first save, from the data for the entry's own day, and refreshed by edits made on that day; edits on later days keep the original line ("that day" is judged by the draft's start day). Habits done counts required habits only. The quests part reads `Finished "A", "B"` or "none"; the habits part shows "-" when no habits were required that day.
- **AC-10**: Entries in the current month can be deleted, with a confirm step. Deleting removes the entry and its check answers, and treats its Change as in AC-13. The day's +15 XP stays, so saving that day again gives no more XP.
- **AC-11**: "Did you do it?" lists each Trying change whose first ask day is on or before the entry's day, plus any change this entry already answered. Each takes Yes or No, or stays unanswered (click the chosen one again to clear it). Answers belong to the entry, give no XP, and never change a status. The Changes list shows "did it N of M nights" (N yes answers, M answered nights, across all entries).
- **AC-12**: "Add a change" in the Changes list creates a Trying change from a line of text (required, trimmed). It starts today and is asked tonight. A change that is not linked to an entry can be renamed, or deleted with a confirm step; deleting it also removes its answers.
- **AC-13**: When you delete an entry, or clear its "change for tomorrow", its Change is deleted if it is still Trying and has no answers. Otherwise it stays, with its status and answers, and is no longer linked to the entry.
- **AC-14**: A backfilled entry (its form was started after its day had ended) can be written for any missed day in the current month. It gives no XP, and its heading and day list row read "(written Dec 8)".
- **AC-15**: A draft for the last day of a month, started that day and saved the next day, is saved to its own day, gives +15 XP, and that earlier month's file is written once, with the AC-8 protection.
- **AC-16**: The resume builder has a saved switch, "Include my daily learning" (on by default). When on, and the last 30 days (ending today) hold non empty "learned" lines, the prompt adds them, newest first, after the records. Only the date and the learned text are included. Starred records are still required.
- **AC-17**: Opening a data file from before this feature upgrades it to `schemaVersion: 2` without losing anything: main first copies the old file to `quest-data.pre-v2-<stamp>.json`, then writes the upgraded file at once, so the copy is made only once. Restoring an old backup does the same, copying the backup being restored. If the copy or write fails, nothing is upgraded and the recovery screen says why.
- **AC-18**: An unsaved draft lives only while the app is open, and lasts until the end of the day after it was started; after that, Save refuses and says why, keeping the text on screen so you can copy it. A backfill draft also cannot be saved once its month has ended. While the Day review is open, Save keeps the draft and says "Finish the Day review first".

## Decision

The JSON file is the source of truth for logs, changes and check answers; the month file is a generated mirror written by main, with a hash check that protects edits you make in Obsidian. The file text and the resume prompt come from pure functions (no file or clock access), so the preview and the saved text always match.

**Implementation skills**: `vitest` (`.claude/skills/vitest/`) · `zustand` (`.claude/skills/zustand/`) · `zod` (`.claude/skills/zod/`) · `electron-dev` (`.claude/skills/electron-dev/`)

## Feature design

**Data model sketch** (full shape in [index.md](index.md); what version 2 adds):

| Where | Field | Type | Value for upgraded data | Meaning |
|---|---|---|---|---|
| `settings` | `resumeIncludeLearning` | boolean | `true` | the AC-16 switch |
| `dailyLogs[]` | `learned` | string, may be empty | `""` | "What did I learn?" |
| `dailyLogs[]` | `checks` | `{ [changeId]: boolean }` | `{}` | answers; no key means unanswered |
| `dailyLogs[]` | `writtenDay` | day | the entry's `day` | the day its first draft was started |
| `changes[]` | `fromLogDay` | day or null | unchanged | null for added or unlinked changes |
| `changes[]` | `askFromDay` | day | `sinceDay` + 1 | first night it is asked |

**State transitions**:
- Entry: draft (unsaved, tied to its day and its start day) → saved → edited or deleted (current month only) → frozen (once its month ends).
- Change: trying → kept → dropped → trying. Linked to an entry → unlinked (AC-13).
- Month file: in sync, or detached (edited outside the app) until you choose to write the app's version.

**Interface surface**: no new IPC (the messages between the screen and the file side) beyond [index.md](index.md): `readMonthFile(month)`, `resolveMonthConflict(month, choice)`, and `saveData` returning `monthFiles` and `conflicts`. Store actions: `saveLogEntry(draft)` where draft is `{ day, startedDay, mood, energy, wentWell, didntGoWell, learned, change, checks }`, `deleteLogEntry(day)`, `addChange(text)`, `renameChange(id, text)`, `deleteChange(id)`, `cycleChange(id)`, `selectLogMonth(month)`, `setResumeIncludeLearning(on)`. A refused action returns a readable message that the screen shows, never failing silently (including while the Day review is open). The draft is held in the store's memory, not saved to disk.

**Which month files main writes on a save**: the current month (the month of `lastProcessedDay` + 1). Also the previous month, only when the incoming data holds an entry for its last day that is new, or has a different `updatedAt`, compared with the saved `quest-data.json` (AC-15). Main never reads a `.md` file to decide this. A month with no entries and no listed changes is not written.

**Rendering a month**: `renderMonthMd(data, month, draft)` judges "started this month" and "status changed this month" by the month being rendered, lists only changes with `sinceDay` on or before its last day, and reads status and counts as they are now. Extra lines inside a text field are indented four spaces, here and in the resume prompt, so your text cannot break the layout.

**Fingerprints and restore**: main keeps `monthFiles` and `recordsFile` from the last data file it read or wrote and puts them into every save, ignoring the screen's copy. A restore or upgrade carries those current values over; only when no current file is readable are the backup's used. Hashes are taken after converting line endings to `\n` and trimming trailing spaces.

**Month file format** (newest first; an empty mood or energy shows `-`):

```markdown
# Daily log · December 2026

## Changes I'm adapting
- [x] Code 30 minutes right after dinner (since Dec 1, kept, did it 5 of 6 nights)
- [ ] Phone stays in another room while studying (since Dec 3, did it 2 of 4 nights)
- [ ] Study on the train (since Dec 2, dropped)

## 2026-12-06 · Sun
Mood 4/5 · Energy 3/5 · Habits 4/5
Quests: Finished "RAG chatbot over company PDFs"
**Went well:** Got sources showing under every answer.
**Didn't go well:** Skipped exercise again.
**Learned:** Chunk overlap matters more than chunk size.
**Change for tomorrow:** Phone stays in another room while studying

## 2026-12-05 · Sat (written Dec 6)
Mood 2/5 · Energy - · Habits 1/5
Quests: none
```

**Resume prompt addition** (placed between the records and the closing "Claude:" line of the [0005](0005-records-and-resume.md) template; when present, that line says "from these records and notes"):

```text
Recent learning (from my daily log):
- 2026-12-06: Chunk overlap matters more than chunk size.
```

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Form | the day, and its start day | stored with the draft: the day picked (today by default), and the store's "today" when the form was opened |
| Form | "Filled in from today" (or from that day) | required habits done / total on the entry's day; records with `source = 'quest'` whose `date` is that game day |
| Form | changes to ask | `changes` with `status = 'trying'` and `askFromDay <= day`, plus keys of the entry's `checks` |
| Save | XP | +15 if `startedDay = day` and no `log` XP event exists for that day |
| Save | XP event | `{ kind: 'log', day: entry day, refType: 'log', refId: entry day, skillId: null, note: 'Daily log' }` |
| Save | `writtenDay` | the draft's start day, set at first save only |
| Save | new change | `sinceDay` = the entry's day, `askFromDay` = the day after, `fromLogDay` = the entry's day, `statusDay` = today |
| Add a change | new change | `sinceDay`, `askFromDay`, `statusDay` = today; `fromLogDay` = null |
| Changes list, file | "did it N of M nights" | counted from `dailyLogs[].checks`, never stored |
| Day list | days and tags | 1st of today's month up to today; "(written …)" when `writtenDay > day` |
| Month list | months and counts | months present in `dailyLogs` or `monthFiles`; entries counted from `dailyLogs` |
| Preview | current month text | `renderMonthMd(data, month, draft)` |
| Draft | whether it can still be saved | today is its start day or the day after |
| Preview | earlier month text | `readMonthFile(month)`, read from disk |
| Conflict check | the last written hash | `monthFiles[month].hash` (set by main only) |
| Resume | learned lines | `dailyLogs` with `day` from today minus 29 to today, non empty `learned` |
| Upgrade | new field values | the table above |

**Key invariants**:
- One entry per day; at most one `log` XP event per day.
- A `checks` key always points at an existing change.
- At most one change is linked to an entry (`fromLogDay`).
- No month file is written while detached.
- Your edited version is always copied to `.backup` before anything overwrites it.
- Old data is copied aside before it is upgraded.

**Security model**: no network. Your reflections stay in the vault (see the vault privacy note in [index.md](index.md)). The resume prompt gets learned lines only, never mood, energy or the other text; read it before you paste it anywhere.

**Configuration required**: none.

**Critical test scenarios**:
- Happy path: write tonight's review with a change, Save: +15 XP, the file shows the entry at the top, the change is listed as Trying and is asked the next night, verifies **AC-1**, **AC-2**, **AC-3**, **AC-5**, **AC-11**.
- Mood only: Save works, +15 XP, the file entry has no empty text lines, verifies **AC-1**, **AC-2**, **AC-3**.
- Backfill a missed day: no XP, "(written …)" tag, habits line from that day, verifies **AC-4**, **AC-9**, **AC-14**.
- Delete the entry behind a Kept change: the change stays, unlinked; behind an unanswered Trying change: it goes, verifies **AC-10**, **AC-13**.
- Add a change directly, answer it tonight: count reads "did it 1 of 1 nights", verifies **AC-11**, **AC-12**.
- Draft started Dec 31, saved Jan 1: +15 XP and `2026-12.md` holds Dec 31, verifies **AC-15**.
- Obsidian edit: change `2026-12.md` by hand, then save: the `.backup` copy exists, the month is detached, the banner offers both choices, verifies **AC-8**.
- Restore a backup, then save: no conflict banner. Resolve a detached month with "Write the app's version": the file is written and stays in sync, verifies **AC-8**.
- Expired draft: started two days ago, Save refuses with a message, verifies **AC-18**.
- Upgrade: a version 1 file loads with every habit and XP event intact, and a `pre-v2` copy exists, verifies **AC-17**.

## Build plan

Tracer Bullet: one thin path through every layer first, then fill it out. Build after [0005](0005-records-and-resume.md), since task 7 extends its resume builder.

1. Upgrade step: schema version 2, `fromLogDay` made nullable, a pure `migrate` function run before validation in load and restore, the `pre-v2` copy and immediate write, new field defaults in `emptyData` (so a fresh start is version 2 too), with Vitest tests on a version 1 file, satisfies **AC-17**
2. Thin thread: `saveLogEntry` for tonight (validation, +15 XP once, habits and quests line), `renderMonthMd` in `src/shared/markdown`, main writes the current month file, and a plain form on the Daily log screen, with the draft's life rules, satisfies **AC-1**, **AC-2**, **AC-3**, **AC-9**, **AC-18**
3. Changes: create, update, unlink or delete from an entry; add, rename, delete and cycle in the list; the "Did you do it?" answers and counts, in the screen and the file, satisfies **AC-5**, **AC-6**, **AC-11**, **AC-12**, **AC-13**
4. Day list: edit and backfill any day this month, delete an entry, the carried draft across a month end, satisfies **AC-4**, **AC-10**, **AC-14**, **AC-15**
5. Obsidian protection: main owned fingerprints, hash check, `.backup` copy, detached state, conflicts in the save result, `resolveMonthConflict`, the banner, satisfies **AC-8**
6. Month files list and live preview, satisfies **AC-7**
7. Resume builder: the saved switch and the learned block in `renderResumePrompt`, with tests, satisfies **AC-16**

## Consequences

**Positive**:
- A tired night still counts, and a forgotten night can still be written.
- Kept or Dropped is backed by a count of real nights.

**Negative / tradeoffs**:
- This is the first data upgrade. An older installed copy of the app cannot open an upgraded file, so reinstall after building and do not use that old copy's "start fresh".
- A backfilled night asks about changes that are Trying now; one you have since marked Kept or Dropped is not listed.
- Clearing a "change for tomorrow" that was already answered, then typing it again, leaves two similar changes.
- The month file is a mirror: edits you keep in Obsidian are not read back into the app.
- Past months are frozen, so a typo from last month stays.

## Follow-up

- [ ] Optional: add the new controls to the design canvas so `#artboard-DailyLog` matches.

## Rationale

Keeping JSON as the source and Markdown as a mirror avoids parsing your free text back into data, which is fragile. Check answers sit on the night's entry, so deleting a night removes its answers with it, and counts are worked out when shown rather than stored. No XP for "Yes" answers and none for backfills keeps the reward on showing up that night and never on ticking Yes. Storing `askFromDay` on each change keeps "when is it first asked" correct even after a change is unlinked from its entry.
