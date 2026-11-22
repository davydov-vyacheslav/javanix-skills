# Skill Tree roadmap

Decisions and constraints. The domain rules live in `CLAUDE.md` ("Decisions on the model"); do not duplicate them here. A decision is not re-litigated without reason; if one looks wrong, say so with reasons.

## Decisions
- Organisation: modular monolith, Spring Boot 4 + Modulith, OpenAPI-first, React + Vite, one image.
- Multi-user, GitHub OAuth only, per-user isolation on every query.
- Offline-first PWA is a later phase; the tree and its rules come first.
- Dependencies are stored as explicit node-to-node edges so the model can grow beyond chains and branch links.
- Docker Compose is local only; production is one Helm chart on k3s.

- i18n en/ru/uk.

## Phases
Each phase is one or more OpenSpec changes (`docs/openspec/changes/`), ordered by dependency. A phase is done when its changes are archived into `docs/openspec/specs`.

0. **Skeleton** (done): Gradle backend, Vite frontend, OpenAPI contract, Compose, CI, agents, OpenSpec layout.
1. **Identity, settings and shell** (done, archived) (`identity-github-oauth`, `settings-module`, `app-shell-ui`): users, credentials, sessions, `/me`, `UserCreatedEvent`; per-user settings (locale fixed at sign-up, IANA timezone); per-user isolation test kit and a test-only authenticated-user helper (no mock login ever). Plus `app-shell-ui`: frontend foundation, login page, settings screen (account, language and timezone, versions, data export and deletion), `GET /info`. Language affects system text only; user data is never translated.
2. **Tree: core and UI** (`tree-core`, proposal written; `tree-ui`): one phase, backend first, then the screens. Core: structure, edges, status chain, deletion, status dates in the user's timezone, branch colour, a sample dataset in the sign-up language, API and tests. No ordering of branches or nodes. UI: read-only tree view (branches as columns, groups, nodes with status, deadline and dates), node detail and editing (including status dates), status transitions with the "archive blocked by successors" flow, edge management, batch/recursive delete; branch create/rename/colour/delete on the tree screen at the root (not in settings).
3. **Deploy**: image build in CI, Helm chart for k3s, production database, backups.
4. **PWA and offline**: installable PWA, IndexedDB cache with a mutation outbox, idempotent writes (ids already client UUIDs), version-based conflicts.
5. **Later, unscheduled**: moving items between parents, deadline reminders and push, node-to-node edges across branches in the UI beyond chains, statistics.
