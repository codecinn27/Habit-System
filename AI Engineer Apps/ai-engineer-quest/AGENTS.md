# AI Engineer Quest

A local Windows desktop game for one player: habits, a quest board, records and a daily log.

## Stack

- **Language / Runtime**: TypeScript (strict), Electron (main, preload, renderer)
- **Framework**: React 19 with Tailwind CSS v4, built by electron-vite, packaged by electron-builder
- **Key dependencies**: zustand, zod, @dnd-kit, electron-log; Vitest for tests
- **Package manager**: npm

## Build approach

Tracer Bullet (one thin path through every layer first, then fill out each part).

## Commands

```bash
npm install
npm run dev          # run the app
npm test             # Vitest
npm run typecheck
npm run lint
npm run build:win    # Windows installer
```

## Specs

In `docs/specs/`. Start at `docs/specs/0001-ai-engineer-quest-architecture/index.md`: data model, game rules, IPC and design system are fixed there. The plan is `docs/scope/scope.md`.

## Rules

- **Functional core**: game rules in `src/shared/` are pure (no I/O, no clock, no random, no input mutation). Pass ids and timestamps in through `Ctx`. File, window and network effects stay in `src/main/` and the renderer store.
- **Derived, never stored**: XP totals, levels, streaks and rates come from the rules. Days are `YYYY-MM-DD` game days.
- **Electron security**: keep `contextIsolation`, `sandbox` and `webSecurity` on, `nodeIntegration` off, and the CSP strict. The UI reaches Node only through `window.quest` (types in `src/shared/ipc.ts`).
- **IPC and files**: main validates every argument with zod and never takes a file path from the UI. Data writes are atomic and queued.
- **Errors**: main validates and throws a readable message; the renderer catches it (`components/ipcError.ts`) and shows why. Never fail silently.
- **Real data**: `../Quest data/` is the player's own journal. Tests use temporary folders. Change the file shape only with a `schemaVersion` migration.
- **Accessibility**: real buttons and inputs with labels, targets at least 40 px, respect reduced motion.

## Tooling

- Lint and format: ESLint and Prettier. Types: `tsc` through `npm run typecheck`.
- Before each commit: lint, format and typecheck (chosen, hook not installed yet).
- Ready means: Vitest passes, then `/check verify` on the real app.
- CI: not yet.
- Careful: `npm run format` rewrites the whole folder, including `.claude/skills/` and `docs/`. Format only the files you changed: `npx prettier --write <files>`.

## Git

- integration: off

## Agent skills

- [electron-dev](.claude/skills/electron-dev/): `pedronauck/skills`, main, preload, IPC, security, packaging
- [typescript-advanced-types](.claude/skills/typescript-advanced-types/): `wshobson/agents`, type design
- [zod](.claude/skills/zod/): `pproenca/dot-skills`, schemas and parsing
- [tailwind-4-docs](.claude/skills/tailwind-4-docs/): `lombiq/tailwind-agent-skills`, styling
- [vercel-composition-patterns](.claude/skills/vercel-composition-patterns/): `vercel-labs/agent-skills`, component design
- [vercel-react-best-practices](.claude/skills/vercel-react-best-practices/): `vercel-labs/agent-skills`, React performance (skip the Next.js only rules)
- [web-dnd-dnd-kit](.claude/skills/web-dnd-dnd-kit/): `agents-inc/skills`, quest board drag and drop

MCP servers: electron-mcp-server (recommended), playwright-mcp-electron (recommended)

## Context files

- [src/renderer/src/store/AGENTS.md](src/renderer/src/store/AGENTS.md): the Zustand store, saving and day rollover
- [tests/AGENTS.md](tests/AGENTS.md): how tests are written here

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
