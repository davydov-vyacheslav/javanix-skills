# Skill Tree roadmap

Decisions and constraints. The domain rules live in `CLAUDE.md` ("Decisions on the model"); do not duplicate them here. A decision is not re-litigated without reason; if one looks wrong, say so with reasons.

## Decisions
- Organisation: modular monolith, Spring Boot 4.2 + Modulith 2.2, OpenAPI-first, React + Vite, one image.
- Multi-user, sign-in only through the portal IdP (OIDC; no GitHub code in this repo, no mock login), per-user isolation on every query.
- Offline-first PWA is a later phase; the tree and its rules come first.
- Dependencies are stored as explicit node-to-node edges so the model can grow beyond chains and branch links.
- No Docker Compose. Local runs use the portal's k3d environment (IdP and database), tests use Testcontainers. Production is one Helm chart on `portal-lib` for the portal's k3s, database on the portal's PostgreSQL cluster, installed by `helm upgrade --install` pinned by version (who runs it is open).
- Stay on Spring Boot; no Micronaut or native rewrite (owner, 2026-12-03). Evidence: the portal's `infrastructure/authServer/README.md` measurements ("Measurements", "Native image findings") show native and Micronaut would not beat a tuned JVM meaningfully; about 80 MB of the tuned IdP's RSS is class metadata and code, not framework overhead. The footprint recipe is applied instead (AOT, SerialGC, caps, small pools, jlink on alpine); AOT cache and native are rejected. Target about 200 MB RSS after load (ceiling 250 MB) is proposed and not confirmed or measured.
- The shell is the shared `@davydov-vyacheslav/widgets` package from 768px up; phones keep their own screens.

- i18n en/ru/uk.

## Phases
Each phase is one or more OpenSpec changes (`docs/openspec/changes/`), ordered by dependency. A phase is done when its changes are archived into `docs/openspec/specs`.

0. **Skeleton** (done): Gradle backend, Vite frontend, OpenAPI contract, CI, agents, OpenSpec layout.
1. **Identity, settings and shell** (done, archived) (`identity-github-oauth`, `settings-module`, `app-shell-ui`): users, credentials, sessions, `/me`, `UserCreatedEvent`; per-user settings (locale fixed at sign-up, IANA timezone); per-user isolation test kit and a test-only authenticated-user helper (no mock login ever). Plus `app-shell-ui`: frontend foundation, login page, settings screen (account, language and timezone, versions, data export and deletion), `GET /info`. Language affects system text only; user data is never translated.
2. **Tree: core and UI** (done, archived) (`tree-core`, `tree-ui`, `tree-map`): one phase, backend first, then the screens. Core: structure, edges, status chain, deletion, status dates in the user's timezone, branch colour, a sample dataset (English titles, at most 20 characters), item names of 1 to 20 characters, API and tests. No ordering of branches or nodes. UI: one radial tree map (root in the centre, branch pills, dashed group frames, circular nodes with status glyphs, dependency arrows, branch filter chips; no Outline, no collapse, no counters), node detail and editing (including status dates), status transitions with the "archive blocked by successors" flow, edge management, single and recursive delete with preview; branch create/rename/colour/delete on the tree screen at the root (not in settings).
3. **Deploy on the portal** (partly done, change `portal-integration`, not archived): done and tested: Boot 4.2.0, Modulith 2.2.0, AOT, OIDC login and logout, portal config endpoint, widgets shell, chart on `portal-lib`, image, compose removed, `infra-contract.md`. Open: footprint measurement and flags (M0, M1, M4, M6, M7), CI never run, ux review, k3d rehearsal, release plumbing, portal prerequisites P1 to P7 (IdP end-session fix first). Database and backups are the portal's CNPG cluster. Remaining work by owner: `docs/openspec/changes/portal-integration/status.md`.
4. **PWA and offline**: installable PWA, IndexedDB cache with a mutation outbox, idempotent writes (ids already client UUIDs), version-based conflicts. Notes from phase 3: the service worker must not intercept `/api/`, `/actuator`, `/oauth2/` or the cross-origin `apps.json`; PWA icons replace the interim logo (there is no `frontend/public` yet); the IndexedDB name uses the skills user id, not the IdP `sub`; logout by full navigation releases the open handle; an expired IdP session never affects the outbox, only the app session; the iOS standalone sign-in hop through the IdP is the riskiest device check; re-measure the footprint after the phase.
5. **Later, unscheduled**: moving items between parents, deadline reminders and push, node-to-node edges across branches in the UI beyond chains, statistics.
