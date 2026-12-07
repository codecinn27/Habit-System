# 0001. AI Engineer Quest desktop app architecture: rationale

Decision record for [index.md](index.md). `/develop` does not need this file; it is the why, for you and for any later change to the decision.

## Context

> ⚠️ Premise note: (1) The request covers a whole product, not one decision: the stack plus five screens. It is written as one umbrella spec (the shared stack, data model and rules) with six child specs, each buildable on its own. (2) You chose strict rules: every habit must be done for the streak, missed habits cost XP, and missed days are counted with no cap. Punishing game mechanics are a known reason people quit habit apps after one bad week ("I already broke it, so why bother"). The level floor, half penalties and two rest days a month soften this; review the rules after four weeks of use (Follow-up in index.md). (3) The code lives inside an Obsidian vault that is also a git repo with no `.gitignore`. Without guards, `node_modules` would be committed and would clutter Obsidian. The spec adds the guards (a vault `.gitignore`, a separate repo for the code, an Obsidian exclusion), and your kb ingest already skips `node_modules`.

**Who it is for.** One person: you, a developer freelancing about 15 hours a week, mostly after 9pm, working toward a hireable AI engineer role (RAG, LangChain, LangGraph, Claude Cowork, MCP, n8n). You run Windows, keep your life in an Obsidian vault, search it with a local kb tool, and work with Claude Code. Your stated priorities are low running cost, shipping fast, and no over engineering.

**What the app must do.** Five areas, agreed through two rounds of clickable designs: Camp (overview: today's habits, current project, skill levels), Habits (a dashboard with add and delete), Quest board (YouTube videos and projects on a draggable kanban, with a popup that asks what you learned on completion), Records (everything you have done, ready to turn into a resume with Claude), and Daily log (a nightly self review saved as one Markdown file per month). A pixel art character with XP and levels ties it together.

**Forces.** It must run as a desktop app on Windows (no mobile). It must cost nothing to run. Your data must be readable outside the app, by Obsidian, your kb search and Claude, because the end goal is turning that history into a resume and portfolio. Data volume is tiny: one user, thousands of items over years. It is built by one part time developer, so every moving part has a real maintenance cost. The look is already approved (cream parchment, pixel fonts, original sprites).

**Cost of not deciding.** Without a fixed data model and fixed rules, each screen would invent its own idea of a day, a streak or an XP total, and they would disagree. The day boundary at 4am, penalties and rest days touch every screen, so they have to be settled once.

## Options considered

### Option 1: Electron with electron-vite, React, TypeScript, Tailwind; JSON file plus generated Markdown

Electron app built with electron-vite and packaged with electron-builder. State lives in one validated JSON file in the vault, and readable Markdown files are written next to it.

**Pros**:
- Direct reuse of your React, TypeScript and Tailwind skills; the largest ecosystem for drag and drop, forms and testing.
- The data is readable by Obsidian, kb search and Claude without any export step.
- No native modules, so no rebuild step for Electron and no installer surprises.

**Cons**:
- Large app size and memory use, which is inherent to Electron.
- One JSON file has no query engine; every read is in memory and every save rewrites the file.

### Option 2: Electron Forge with Vite, React, TypeScript; SQLite (better-sqlite3)

Electron's official toolkit, with a real database file.

**Pros**:
- Official tooling, with packaging built in.
- SQL queries and constraints, which scale to much larger data.

**Cons**:
- better-sqlite3 is a native module: it has to be rebuilt for each Electron version, which is a common source of install and packaging failures.
- A `.sqlite` file is opaque to Obsidian, kb search and Claude, so you would need an export step to get the readable files you want.

### Option 3: Tauri 2 with React and TypeScript (Rust backend)

A lighter desktop shell that uses the system WebView2 and a Rust core.

**Pros**:
- Installers around 10 MB and much lower memory use.
- Strong security defaults.

**Cons**:
- The backend is Rust, a new language for you, which slows a part time build.
- You asked for Electron, and the ecosystem and examples for this kind of app are thinner.

### Option 4: A local web app in the browser (Vite or Next.js, with a small local Node server)

The same React UI served on localhost and opened in a browser tab.

**Pros**:
- No desktop packaging at all; the dev loop is identical to your web work.

**Cons**:
- Not a desktop app: no window of its own, and the server has to be started every time.
- The browser can't safely write into your vault without the local server, which you would then maintain anyway.

## Rationale

Option 1 fits every force in Context: it is what you asked for (Electron), it reuses the skills you already have, and its storage is readable by the exact tools you will use to turn your history into a resume (Obsidian, kb search, Claude). The data is small enough that a single JSON file held in memory is simpler and safer than a database; validation on load and on every IPC message, atomic writes, and daily backups cover the integrity a database would otherwise give you.

Option 2's SQLite is the better tool for large or query heavy data, but this app has neither, and the native module rebuild is a recurring cost for a solo, part time builder. Option 3 would win on size and memory, which matter little for a personal app on your own machine, and it adds Rust to the learning load. Option 4 drops the desktop experience you asked for.

The game rules sit in `src/shared` as pure functions because they are the riskiest part of the app (dates, a 4am boundary, penalties, a level floor, streaks with rest days). Pure functions can be covered fully by fast unit tests, and both main and renderer can use them. The XP event list exists so that undo, deletions, penalties with a level floor and "XP gained today" stay exact, rather than patching one total in many places.

## Decision log (from the design conversation, 2026-12-06)

| Question | Your answer |
|---|---|
| References section | None, keep it clean |
| Where the code lives | Inside `AI Engineer Apps`, with guards |
| App name | AI Engineer Quest |
| Platforms | Windows only |
| Build tooling | electron-vite + electron-builder |
| Language | TypeScript |
| UI framework | React |
| Styling | Tailwind CSS |
| Data folder | Vault: `AI Engineer Apps/Quest data`, changeable in Settings |
| Storage format | One JSON file plus daily backups (keep 14) |
| Records for Claude | JSON plus an auto written `Records.md` |
| Claude integration | Copy the prompt and save it as `.md` (no API) |
| Day reset | 4am, changeable in Settings |
| Habit schedule | Every day only |
| Streak rule | Every habit done |
| Missed days | Lose some XP |
| Penalty size | Half the habit's XP per missed habit |
| Level floor | Penalties never drop you below your level |
| Rest days | Yes, 2 per month |
| Catch up after time away | Every missed day, no cap |
| Quest XP | Set per card: filled in by type (video 60, project 150), editable from 10 to 500 |
| Bonuses | Daily log +15 and perfect day +50 |
| YouTube cards | Fetch the title and thumbnail automatically; clicking opens the browser |
| Skills list | Editable |
| Obsidian edits to month files | Keep your edits: back up and ask |
| "Changes I'm adapting" list | Yes, keep it |
| Entry order in month files | Newest first |
| Editing past log entries | Any day in the current month |
| First launch | Fresh start with no skills; you add skills later |
| Edit and delete | Edit and delete anything, with a confirm step |
| Reminders | None in v1 |
| Data model | Confirmed as drawn |
| Git | The app gets its own repo |
| Agent skills | Installed 8: electron-dev, vercel-composition-patterns, typescript-advanced-types, tailwind-4-docs, zustand, vitest, playwright-cli, webapp-testing. The dnd-kit skill failed (repo not reachable). |
| MCP servers | Skipped for now |

### Change: one repo (2026-12-07)

This replaces the "Git" row above and the separate repo in premise note (3). The app was committed inside `Habit-System` together with the notes, and you chose to keep it that way and to keep `quest-data.json` committed. One repo is less to manage for one person. The cost: your journal and moods travel with the code, so the repo has to stay private, and publishing the app as a portfolio piece means splitting it out first. The runner up was a separate app repo, as first planned.

### Cross check (same model, 2026-12-07)

A fresh, read only review found 35 open gaps and conflicts. You chose to apply every recommended fix. The main ones: main owns the generated file hashes (no false "edited in Obsidian" alarms); files are forced to disk before rename; the 4am rollover opens the Day review on top of the open screen and drafts keep their day; "today" changes only in the rollover check; deleting a habit takes effect tomorrow (closing a loophole that made today perfect); a rest day is never a perfect day; one penalty event per day; total XP is a running total floored at 0; a data folder lock stops two copies writing; external edits to `quest-data.json` are copied aside; backups can be restored from Settings; thumbnails are built from the video ID; changing a record's skill moves its XP; only the current month's log file is written, an edited one is detached at once, and older changes that settle this month still show; log entries in the current month can be deleted.

### Calls made by the architect (recommended, not asked)

| Decision | Pick | Why | Runner up |
|---|---|---|---|
| App state | Zustand | Small store, simple to persist as one object | React context with `useReducer` |
| Drag and drop | @dnd-kit | Keyboard support and sorting across columns | Native HTML drag and drop |
| Validation | zod, shared by main and renderer | One schema checks the file and every IPC message | Hand written guards |
| Dates | Pure functions over `YYYY-MM-DD` | The rules are simple and fully tested | date-fns |
| Tests | Vitest for `src/shared` first | The rules are the riskiest code | Playwright end to end first |
| Logging | electron-log to a local file | Something to read when it breaks | Console only |
| Packaging | NSIS installer, unsigned, no auto update | Personal use on one machine | Portable `.exe` |
| XP history | An XP event list, with totals derived from it | Exact undo, corrections and the level floor | A single stored total |
| New habits | Required from the next day | Adding a habit never spoils today's perfect day | Required immediately |
| Deleting habits | Soft delete (`deletedDay`) that takes effect tomorrow | Past streaks never change, and deleting can't make today perfect | Hard delete |
| Penalty rounding | Round down (`floor`) | Slightly kinder, simple to test | Round up |
| Skill XP and penalties | Penalties never reduce skill XP | Skills show learning done, not days missed | Reduce both |
| Corrections | May lower your level; only penalties respect the floor | A correction fixes a mistake, it is not a punishment | Floor for everything |
| Manual records | Give no XP | Stops back dating for easy XP | Give XP by type |
| Missed day review | A Day review dialog before penalties | Lets you mark rest days and "I did it but forgot to tick" honestly | Apply penalties silently |
| Packaged first run | Ask for the data folder once | The installed app can't know your vault path | Hard code the path |
| Clock moved backwards | Today never goes behind `lastProcessedDay + 1` | Settled days are never reopened | Trust the clock |
