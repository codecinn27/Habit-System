# Verify: Habits · spec 0001.3 · updated 2026-12-08

_Steps derived from spec 0001.3 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Use a temporary data folder, never `../Quest data/`.

## UI / manual

- [x] Open Habits with some history → the four stat cards show, and the line under TODAY reads "N left before 4am" → AC-1
- [x] Look at the TODAY line with no habits, only new habits, all done, and on a rest day → "add a habit to start", "starts tomorrow", "all done for today", "rest day, nothing is due" → AC-1
- [x] Add a habit with Enter, then try the same name in capitals → it appears at the bottom tagged "starts tomorrow" at 15 XP by default; the second is refused with a reason → AC-2
- [x] Try an empty name and a 61 character name → neither is saved → AC-2
- [x] Check a habit row → today button, name, XP, skill chip, 35 squares with today outlined, streak, best, 30 day rate or "new", edit and delete → AC-3
- [x] Tick then untick a habit with a skill → XP and skill XP go up with a toast, then come back down → AC-4
- [x] Tick a habit, then change its XP, name and skill → the XP already earned stays; the next tick uses the new values → AC-5
- [x] Press Escape in the edit dialog → it closes and focus returns to the pencil → AC-5
- [x] Delete a habit and answer No, then Yes → No keeps it; Yes tags it "removed after today", removes its delete button and keeps edit; today still counts it → AC-6
- [x] Move to the next day → the deleted habit is gone from all four tabs and past days are unchanged → AC-6
- [x] Tick the last required habit, then untick one → "Perfect day!" +50 once, then taken back → AC-7
- [x] Take a rest day on a perfect day, then undo it → +50 removed, streaks paused, button reads "Undo rest day", then restored → AC-8
- [x] Use both rest days in a month → the button is disabled on the next normal day → AC-8
- [x] Check the legend under each tab and the grid's accessible summary → Today has five entries; no legend with no habits → AC-9
- [x] Remove all habits → each tab shows its own empty message; the rest day button is hidden → AC-10
- [x] Open Week, Month and Year → Today opened first; the other three look as before and the today tick works in Week and Month → AC-11
- [x] Resize to the minimum window and to 1440 wide → rows wrap neatly, nothing is cut off → AC-3

## Value sources

- [x] Set the day reset hour to 13 → the TODAY line and the page header say "1pm" → AC-1
- [x] Tick a habit that started yesterday while another was added today → done / required counts only the required one → AC-1
- [x] Seed perfect days in this month and last month → PERFECT DAYS counts only this month → AC-1
- [x] Seed one old habit and one new habit → 30 DAY RATE ignores the new one; with only new habits it reads "new" → AC-1
- [x] Seed two habits with different current runs → LONGEST STREAK shows the higher one, not an older best → AC-1
- [x] Seed done, missed, rest and days before the start → each square has the right fill → AC-3
- [x] Seed a rest day inside a run → streak and best skip it and the rate leaves it out → AC-3
- [x] Seed rest days in last month and this month → "N of 2 left" counts only this month → AC-8

## Commands

- [x] `npm test` → all tests pass → AC-1 to AC-7
- [x] `npm run typecheck` → no errors
- [x] `npm run lint` → no errors

## Acceptance criteria coverage

- AC-1 stat cards and value sources · AC-2 add form · AC-3 rows and grid · AC-4 tick and untick · AC-5 edit · AC-6 delete · AC-7 perfect day · AC-8 rest day · AC-9 legend and summary · AC-10 empty states · AC-11 tabs

# Verify: Records and resume · spec 0001.5 · updated 2026-12-09

_Steps derived from spec 0001.5 acceptance criteria. `/check verify` runs these; `/test` locks the durable ones._

Use a temporary data folder, never `../Quest data/`. The quest board is not built yet, so seed quest records, skills and Done cards into `quest-data.json`.

## UI / manual

- [ ] Open Records with one record of each type, two starred → RECORDS 4, PROJECTS 2, VIDEOS AND COURSES 2, IN RESUME 2 → AC-1
- [ ] Seed "Oct 2026" (month only), Oct 2 and Sep 30 → order is Oct 2, Oct 2026, Sep 30; each card shows date, type, skill chip, title, Learned, Built, Value ("Not recorded" when empty), link and star button → AC-2
- [ ] Search a word from title, learned, built and value in turn, in capitals → each finds its record; type chips and the skill picker narrow it; "Showing N of M" follows → AC-3
- [ ] Pick a skill, then delete its last record → the picker returns to All skills → AC-3
- [ ] Add past record with no title, no month, no learned, day 31 in November, and an `ftp://` link → each is refused with a reason → AC-4
- [ ] Add a valid past record → it is starred, and the sidebar XP does not change → AC-4
- [ ] Edit a quest record from 150 to 100 XP → −50 XP toast, level can drop → AC-5
- [ ] Change a quest record's skill → the old skill loses its XP, the new one gains it, total XP stays → AC-5
- [ ] Edit a record whose skill is archived → it is offered as "(archived)" and saving keeps it; a manual record has no XP field → AC-5
- [ ] Delete a quest record, answer Keep it, then Delete → XP is taken back and its Done card leaves `quests` → AC-6
- [ ] Delete a manual record → it goes with no XP change → AC-6
- [ ] Rename a skill in the data file, restart, change any record → `Records.md` shows the new name → AC-7
- [ ] Edit `Records.md` in Obsidian, then star a record → your copy is in `.backup/Records.edited-YYYYMMDD-HHmm.md` and `Records.md` is regenerated → AC-7
- [ ] Change only line endings or trailing spaces in `Records.md` and save → no backup copy → AC-7
- [ ] Star 3 records, pick Case study, press Copy for Claude → "Copied!" for 2 seconds; the clipboard matches the template, newest first → AC-8
- [ ] Change the target role and output, restart → both are kept → AC-8
- [ ] Press Save as .md → a toast names the file in `Resume prompts/` → AC-8
- [ ] Unstar everything → "Star a few records first." and both buttons disabled → AC-9
- [ ] Use only the keyboard: add, edit, Escape, delete → focus is never lost → AC-4 to AC-6
- [ ] Resize to the minimum window → nothing is cut off; the resume builder sits under the list → AC-1

## Value sources

- [ ] Set a record's `date` with `datePrecision` month and then day → the label reads "Oct 2026" and "Oct 5, 2026" → AC-2
- [ ] Change the newest record → "Updated" in `Records.md` is today's local date; with no records the line has no "Updated" → AC-7
- [ ] Restore a backup, then save → no new `Records.edited` copy → AC-7
- [ ] Press Save as .md twice in one minute → two files, the second ends in `-2`; the name uses the local time of the press → AC-8

## Commands

- [ ] `npm test` → all tests pass → AC-2 to AC-8
- [ ] `npm run typecheck` → no errors
- [ ] `npm run lint` → no errors

## Acceptance criteria coverage

- AC-1 stats · AC-2 list and sorting · AC-3 search and filters · AC-4 add · AC-5 edit and corrections · AC-6 delete · AC-7 Records.md · AC-8 resume builder · AC-9 empty builder
