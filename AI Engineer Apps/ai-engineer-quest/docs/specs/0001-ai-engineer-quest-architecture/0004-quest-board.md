# 0001.4 Quest board

**Date**: 2026-12-06
Part of [0001 AI Engineer Quest architecture](index.md). Design: canvas artboard `#artboard-QuestBoard`.

## Summary

The Quest board is a kanban (columns you drag cards across) for everything you plan to learn: YouTube videos and projects. Paste a YouTube link and the app fills in the title and thumbnail for you. When you drag a card to Done, the app asks what you learned, what you built and how it could help a company, saves your answers as a Record, and gives you the card's XP. Those answers are what later become your resume.

## Requirements

**User stories**:
- As the player, I want to queue YouTube videos and projects so that I always know what to learn next.
- As the player, I want to drag cards across columns so that progress feels physical and quick.
- As the player, I want to be asked what I learned when I finish something so that every finished quest becomes proof I can show employers.

**Acceptance criteria**:
- **AC-1**: The add form has a type toggle (YouTube video, Project). Video: link (required), title (filled in automatically, editable), skill (optional) and XP (starts at 60). Project: title (required), skill (optional) and XP (starts at 150). XP must be a whole number from 10 to 500. Add puts the card at the top of To learn.
- **AC-2**: A video link must be `youtube.com/watch?v=ID`, `youtu.be/ID`, `youtube.com/shorts/ID` or `youtube.com/embed/ID` (ID is 11 characters of letters, digits, `_` or `-`); anything else shows "That doesn't look like a YouTube video link."
- **AC-3**: After a valid link is entered, the app looks up the title within 5 seconds and fills it in; if the lookup fails or you're offline, a note asks you to type it. The thumbnail is built from the video ID (`https://i.ytimg.com/vi/<ID>/hqdefault.jpg`), and a placeholder shows whenever the image can't load (for example offline).
- **AC-4**: Three columns, To learn, In progress and Done, each with a count. Cards show the thumbnail (videos) or a project icon, a meta line ("YouTube video" or "Project"), the title, the skill chip and "+N XP".
- **AC-5**: With the mouse you can drag cards between To learn and In progress and reorder them within a column; the column under the card highlights while dragging. With the keyboard you can use the Start and Back buttons on each card, or focus a card's handle, press Space to lift, use the arrow keys to move, and press Space to drop.
- **AC-6**: Dropping a card on Done, or pressing Complete, opens the Quest complete dialog: "What did you learn?" (required), "What did you build or produce?" and "How could this help a company?". Save creates a Record (source quest, the card's title and type, today's date, link = the video URL or empty for projects, the card's skill and XP, not starred, blank answers stored as empty), gives the card's XP (and skill XP), moves the card to Done marked "Logged <date>", and shows the toast (and LEVEL UP if earned). "Not yet" closes the dialog and leaves the card where it was.
- **AC-7**: Done cards are read only and can't be dragged; their title, date and "+N XP claimed" come from the linked record, so they stay correct after the record is edited. "Clear done" hides every done card from the board; the records stay untouched.
- **AC-8**: Cards in To learn and In progress have Edit (title, link, skill and XP, same rules) and Delete (with a confirm step; no XP changes).
- **AC-9**: Clicking a video card's thumbnail or title opens the video in your default browser.
- **AC-10**: Empty columns show a hint: To learn says "Add a video or project above"; Done says "Drop a card here when you finish it. You'll write what you learned, and it goes to Records."

## Decision

@dnd-kit handles drag and drop (pointer and keyboard sensors); the YouTube lookup runs in main through `net:youtube`; the Quest complete dialog is a shared component that Camp (0002) also opens.

**Implementation skills**: `zustand` (`.claude/skills/zustand/`) · `vercel-composition-patterns` (`.claude/skills/vercel-composition-patterns/`) · `electron-dev` (`.claude/skills/electron-dev/`, for the main process lookup)

## Feature design

**Data model sketch**: `quests` and `records` from [index.md](index.md). Completing a card writes `completedAt`, `recordId` and `column = 'done'`, adds one record, and adds one `quest` XP event.

**State transitions** (one card): `todo` ↔ `doing` (drag or Start/Back) → `done` (only through Save in the Quest complete dialog) → hidden (Clear done). A done card never goes back. Deleting its record in Records (0005) removes the card too.

**Interface surface**: `window.quest.fetchYouTube(url)` and `openExternal(url)` from index.md. Store actions: `addQuest(input)`, `editQuest(id, input)`, `deleteQuest(id)`, `moveQuest(id, column, index)`, `completeQuest(id, { learned, built, value })`, `clearDone()`.

**Value sourcing**:
| Action | Value produced / displayed | Source |
|---|---|---|
| Add video | title | oEmbed lookup (`title`); on failure, the typed title |
| Card | thumbnail | built from the video ID in `url`; a placeholder when the image fails to load |
| Add | default XP | the card type: video 60, project 150 |
| Add | position | `order` lower than every card in To learn |
| Drag | new column and position | the drop target from @dnd-kit |
| Complete | record date | today's game day |
| Complete | record title, type, link, skill, XP | the card's `title`, `kind`, `url`, `skillId` and `xp`; `starred` false |
| Done card | title, date, XP | the linked record |
| Complete | learned, built, value | the dialog's fields |
| Board | counts | cards per `column`, excluding `hidden` |

**Key invariants**:
- Card XP is a whole number from 10 to 500.
- A card's XP is given exactly once, when it is saved as done.
- Every visible done card points to an existing record.

**Security model**: the only network call is the oEmbed lookup in main, given a validated YouTube URL. Thumbnails load only from `https://i.ytimg.com` (CSP). Links open in the browser, never inside the app.

**Configuration required**: none (oEmbed needs no key).

**Critical test scenarios**:
- Happy path: paste a link, the title fills in, add it, drag to In progress, then to Done; fill in the dialog and Save. Now there is a record, +60 XP, and the card shows "Logged", verifies **AC-1**, **AC-3**, **AC-5**, **AC-6**.
- Cancel: drop on Done, press "Not yet"; the card is back in its column with no XP, verifies **AC-6**.
- Offline: the lookup fails, the title must be typed, and the card shows a placeholder thumbnail, verifies **AC-3**.
- Bad link: a Vimeo link is refused with the message, verifies **AC-2**.
- Keyboard only: lift a card with Space, move it with the arrows, drop it, verifies **AC-5**.

## Build plan

1. Store actions (add, edit, delete, move, complete, clear done) with validation, and a YouTube URL parser in `src/shared` with Vitest tests, satisfies **AC-1**, **AC-2**, **AC-6**, **AC-7**, **AC-8**
2. Main `net:youtube` handler (oEmbed with a 5 second timeout, returning null on any failure) and the add form, satisfies **AC-1**, **AC-3**
3. Board UI: three columns with counts, cards, empty hints, open in browser, satisfies **AC-4**, **AC-9**, **AC-10**
4. Drag and drop with @dnd-kit: sortable columns, a droppable Done column, pointer and keyboard sensors, satisfies **AC-5**, **AC-6**
5. Quest complete dialog (shared with Camp), satisfies **AC-6**
6. Edit dialog and delete confirm, satisfies **AC-8**

## Consequences

- Done is final: to undo a completion, delete the record in Records, which also reverses the XP.
- Only two card types for now (video and project); courses and freelance work enter through Records as past records.

## Rationale

Asking "what did you learn, what did you build, what is it worth to a company" at the moment of completion is what turns a learning log into resume material. Doing it in the drop to Done step means it is never skipped.
