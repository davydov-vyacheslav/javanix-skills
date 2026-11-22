# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## State

Phases 0 and 1 are done (see `docs/ROADMAP.md`; specs in `docs/openspec/specs/`: identity, settings, app-shell). Working end to end: GitHub login, sessions and CSRF, `/me`, export and delete account, settings (language, timezone), `GET /api/v1/info`, the SPA with the login page and the settings screen (en/ru/uk), the test kit (`Api`, `TestUsers`, `GithubStub`). No domain code yet: the `tree` module is an empty `package-info`. Next: phase 2, `tree-core` (proposal in `docs/openspec/changes/tree-core/`), then `tree-ui`. `SettingsService` and `UserSettingsView` currently live in `settings.internal`; move them to the module root when `tree` becomes their first consumer.

## Commands

- Backend (`backend/`, Gradle wrapper, JDK 25): `./gradlew test`; one class `./gradlew test --tests '*ModulesTests'`; one method `./gradlew test --tests 'com.javanix.skill.ArchitectureTests.noStandardStreams'`; run `./gradlew bootRun --args=--spring.profiles.active=dev` (needs Postgres: `docker compose -f deploy/docker/docker-compose.yml up -d postgres`). `compileJava` first generates server interfaces from `api/openapi.yaml` into `build/generated/openapi`.
- Tests that use `@IntegrationTest` start Postgres via Testcontainers and need Docker; `ModulesTests`, `ArchitectureTests` and the pure unit tests do not. `src/test/resources/application.properties` supplies the test GitHub client id and secret; run the app itself with `SKILL_GITHUB_CLIENT_ID` and `SKILL_GITHUB_CLIENT_SECRET` set (README: OAuth App setup). Testkit: inject `Api` and `TestUsers` (real sessions, no production bypass); every module needs a two-user isolation test.
- Frontend (`frontend/`, Node 24): `npm ci`; `npm run dev` (:5173, proxies `/api` to :8080); `npm run lint`; `npm run typecheck`; `npm test -- --run`; one file `npx vitest run src/App.test.tsx`; `npm run build`. `src/api/schema.d.ts` is generated from the contract (`npm run api:gen`, run automatically by the other scripts) and git-ignored.
- Contract lint: `cd frontend && npm run api:lint`.
- Single image: `cd deploy/docker && cp .env.example .env && docker compose up --build` (http://localhost:8080). The Docker build works (verified: image builds, the app answers on :8080).

## Layout

`api/openapi.yaml` (contract, source of truth for server interfaces and the TS client), `backend/` (package `com.javanix.skill`, modules `api` and `common` open, feature modules like `tree`), `frontend/` (Vite + React), `docs/` (`ROADMAP.md`, `REVIEW_LESSONS.md`, `openspec/`, `design/`), `deploy/docker/`, `.claude/agents/` (architect, backend-dev, frontend-dev, ui-designer, ux-reviewer, code-reviewer). Flow: proposal -> spec delta (+ OpenAPI change) -> tasks -> implementation -> review, under `docs/openspec/`. `ArchitectureTests` enforces the inherited review rules (`docs/REVIEW_LESSONS.md`).

## Product

Skill Tree: a personal-development skill tree. Pillars (directions: sport, certifications, soft skills, projects) are columns; branches grow from them; leaf nodes are things to do.

- Node kinds: **group/branch** (no status, only structure) and **node** (completable unit).
- Node status chain: `not_started` -> `active` -> (`archived` | `done`). `active` is allowed only when all predecessors are `done`.
- A node may have a deadline and free-form details; the dates it became active, done or archived are stored.
- Example: Sport -> Aikido (sequential 1-4 dan), Running (sequential 5-10-21-42 km, each with an optional deadline or completion date).
- Dependencies: sequential chains inside a branch plus links between branches.

## Stack (decided)

Modular monolith: Spring Modulith modules, OpenAPI-first contract, one image serving the built frontend. Roadmap and phases: `docs/ROADMAP.md`.
- Backend: Java 25, Spring Boot 4, Gradle Kotlin DSL, Spring Modulith, PostgreSQL + JPA + Flyway. OpenAPI-first: `api/openapi.yaml` is the contract; server interfaces and the TS client are generated.
- Frontend: React + TS + Vite, Tailwind, TanStack Query, built to static assets served by the Spring jar (one image).
- Auth: multi-user, GitHub OAuth only. Every user-owned table has `user_id`, every query is scoped, cross-user access returns 404, each module has an isolation test.
- Offline-first PWA (IndexedDB cache + mutation outbox, idempotent writes with client UUIDs), delivered as a later phase.

## Other decided conventions

i18n en/ru/uk (the user's locale is fixed at sign-up from Accept-Language and stored per user; before sign-in the device locale applies). Docker Compose is local only; production is one Helm chart on k3s (not built yet). Flyway `V001` is edited in place until the first deploy, append-only after. No emoji in docs and commits.

## Product rules beyond the graph

- The UI language affects system text only; user-entered data (titles, details) is never translated. Server errors carry a `code`, the client translates it.
- Items (branches, groups, nodes) have no user-defined order: siblings by creation time, chain nodes by their edges.
- Only branches (direct children of the root) have a colour; everything below inherits it read-only.
- A new user gets a sample tree in their sign-up language (`en` default); afterwards its titles are ordinary user data.
- Branch management (create, rename, colour, delete) lives on the tree screen at the root, not in settings.

## Domain design constraints

- Dependencies must not be baked into the tree shape. Store them as explicit predecessor -> successor edges between nodes (chains are just ordered edges, branch-to-branch links expand to or reference edges), with cycle rejection. Today's UI only needs chains and branch links, but arbitrary node-to-node edges must be addable later without rewriting the core.
- Status transitions and "may become active" are domain rules enforced on the server, not in the UI.

## Decisions on the model

Structure
- There is one root per user: the center the pillars (sport, certifications, soft skills, projects) grow from. Group nesting below it is arbitrary depth (root -> pillar -> branch -> sub-branch ...): a self-referencing parent, no fixed level count. Groups have no status.
- Dependencies are directed edges (predecessor -> successor) forming a DAG; cycles are rejected.

Edge invariant, checked on every edge creation and status change (server side). For each edge `u -> v`:
- `v` is `active`, `done` or `archived` => `u` is `done` (an active task never has an unfinished predecessor).
- `v` is `not_started` => `u` is anything except `archived`.
- `archived` has no outgoing edges: it is a dead end ("tried, did not work"), nothing depends on it.

Status transitions
- `not_started -> active`: explicit user action, allowed only if all predecessors are `done`. Never computed.
- `active -> done`: allowed (predecessors are `done` by the invariant).
- `active -> archived`: the only way into the archive (not from `not_started`). Rejected while the node has successors; the user is told to either delete the successors or rewire their edges manually. No automatic edge deletion.
- No reopening: `done` and `archived` are terminal.

Edge changes
- Creating an edge that violates the invariant is rejected (e.g. an unfinished predecessor cannot be added to an `active` node). `done -> done` edges are allowed (history correction).
- Rewiring = add the new edge, then remove the old one.
- An edge may be removed only if the successor still has an alternative path to the root: no orphan node groups may appear. Edges between closed nodes are history and are not removed.

Deletion
- A node without successors can be deleted; its edges go with it. Several nodes can be deleted in one request (validated and applied atomically as a whole).
- A node with successors can be deleted only with an explicit `recursive` flag, and only if its subtree (the node plus all transitive successors) has no edges to or from nodes outside that subtree. Otherwise the request is rejected and the offending edges are reported. Deleting a group follows the same check.

- A group is a status-less, always-satisfied predecessor of its entry nodes (nodes without predecessors). The path to the root runs root -> group -> entry node -> ... over dependency edges; removing an edge is allowed only if the successor keeps another such path.
- `done` and `archived` nodes are deleted by the same general deletion rules, no special case.

Terminology and shape (owner's examples; "branch" = top-level direction under the root, below it groups nest freely, a node may hang directly under a branch or any group):
```
sport (branch) - aikido (group) - 1 dan - 2 dan - 3 dan - 4 dan            (chain of nodes)
sport (branch) - running (group) - 5 km - 10 km - 21 km
soft skills (branch) - languages (group) - english (group) - B1 - B2 - C1
soft skills (branch) - languages (group) - spanish (group) - A1
soft skills (branch) - diction (node, directly under the branch)
```
Entry nodes here: 1 dan, 5 km, B1, A1, diction. Cross-branch dependencies are ordinary edges between nodes.

## Open questions (resolve and record before implementing the affected part)

