# Renderer store

## Overview

One Zustand store holds the game data and "today". It applies the pure rules from `@shared/rules` and saves through `window.quest`.

## Key files

| File | Owns |
|---|---|
| quest.ts | State, actions, debounced save, day rollover, toasts, shared selectors |
| ids.ts | Ids and timestamps handed to the rules as `Ctx` |

## Conventions

- Actions that change today go through `act` (runs rollover first, blocked while the Day review is open), then `commit`.
- `commit` is the path for data changes: it reports XP and level changes and schedules the save.
- Game logic belongs in `src/shared/rules/`, with tests. The store only wires it up.
- Keep the existing shape (actions inside one `create` store). The zustand skill describes another project's layout (action classes, replicas): use its selector advice, not its file structure.

## Gotchas

- A save is forced 700 ms after the first unsaved change, so the data is on disk within the 1 second the spec asks for.
- When main rejects the data (`INVALID_DATA`), saving stays blocked until the folder is loaded again. Do not add a retry for it.
- Save timers and flags live at module level, so tests need a fresh module for each case.

## Agent skills

- [zustand](../../../../.claude/skills/zustand/): `lobehub/lobehub`, selectors and store patterns

## Related specs

- [App shell and data](../../../../docs/specs/0001-ai-engineer-quest-architecture/0001-app-shell-and-data.md)

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
