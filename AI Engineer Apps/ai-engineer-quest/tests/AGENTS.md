# Tests

## Overview

Vitest tests in a Node environment, covering the shared rules, the main process file handling and the renderer store.

## Conventions

- Files are `tests/**/*.test.ts`: rules at the top level, then `main/` and `renderer/`.
- Rules and the store run for real. Fake only the edges: `window.quest`, `electron-log`, the clock.
- File tests use a real temporary folder and remove it afterwards. Never point a test at `../Quest data/`.
- Fix the clock with `vi.setSystemTime` so game days stay stable.
- No end to end tests yet. When they arrive, put them in `tests/e2e/` and move the two browser skills below there.

## Agent skills

- [vitest](../.claude/skills/vitest/): `antfu/skills`, test and mocking patterns
- [playwright-cli](../.claude/skills/playwright-cli/): `microsoft/playwright-cli`, driving the app for end to end checks
- [webapp-testing](../.claude/skills/webapp-testing/): `anthropics/skills`, browser based testing

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
