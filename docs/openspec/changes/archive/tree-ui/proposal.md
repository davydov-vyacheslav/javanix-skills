# tree-ui

## Why
`tree-core` gives the server-enforced tree, edges, statuses and deletion rules, but there is no screen. The owner needs to see the whole skill tree at a glance (branches as columns, dependencies as arrows) and to change it without ever being able to break a rule: the UI explains server refusals instead of hiding them.

## What changes
- Capability `tree-ui` (new): the tree screen at `/`, the node detail panel, status transitions, edge management, deletion, branch management.
- Main view: an SVG graph (branch columns, nested group boxes, node cards with status, deadline and dates, dependency arrows including cross-branch ones). Alternative view: an accessible outline (nested list) with the same operations. Both are first-class; neither is a fallback.
- Phone support: native pan, zoom buttons, collapsible branches (one expanded by default), detail as a bottom sheet, tap targets of at least 44px.
- Client-side translation of every tree problem code (en/ru/uk); structured problem details (`has_successors`, `subtree_has_outside_edges`) become guided flows, not error strings.
- Design system extension: 8 branch-colour tokens (light and dark), status visuals, node card, tree screen (see `docs/design/design-system.md`).
- `/` stops redirecting to `/settings`; the shell gets a header with a Settings link.

## Not in this change
Backend and the OpenAPI contract (`tree-core`), offline and outbox (phase 4), moving items between parents, reordering, drag and drop, reminders, statistics, free-form node-to-node edge editing beyond the dependency pickers described here, graph libraries.

## Impact
Frontend only: `frontend/src/features/tree/**`, small additions to `src/api/problems.ts`, `src/i18n/*`, `src/index.css`, `src/App.tsx`, `src/components/`. No new runtime dependencies. Depends on `tree-core` task 1 (OpenAPI) so the generated client types exist; screens can be built against it before the endpoints are implemented, using the mock API in `src/test/mockApi.ts`.
