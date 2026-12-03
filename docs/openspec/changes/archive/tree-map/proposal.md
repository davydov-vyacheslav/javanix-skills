# tree-map

## Why
The column and card graph of `tree-ui` shows structure poorly once a tree grows: columns get tall, cross-branch arrows run across the whole screen, and the outline had to exist as a second view. The owner approved a radial map (prototype v6: `docs/design/prototypes/tree-radial.md`, `tree-radial.html`): the root in the centre, branches as coloured pills around it, groups as dashed frames, nodes as circles. It is the only view.

## What changes
- `tree`: the name (title) of every item is 1..20 characters (was 200). Long text lives in `details`, which only nodes have; groups and branches have no details and get no description. Sample titles stay within 20 characters (they already do).
- `tree-ui`:
  - REMOVED: Outline view, the Graph/Outline toggle and its stored choice, collapse and expand of branches, "done of total" counters, the phone default to the outline, the column/card layout, the node card, the 75-150% zoom and the collapsed-branch strips.
  - ADDED/MODIFIED: radial map (layout, connectors, node and frame visuals, label declutter), branch filter chips (a filter, not a collapse), legend, pan/zoom/fit, selection and detail panel (kept), keyboard operation of the map, locked versus startable nodes, name field with maxlength 20 and live counter, collision audit as a developer aid (`?debug`).
- Accessibility trade-off: dropping the Outline removes the only list overview of the tree. The detail panel (`Depends on` / `Unlocks` lists, jump rows) and keyboard navigation are the non-visual route. Accepted by the owner for now and recorded as an open risk (design.md).
- Design system: the Tree section is replaced by the prototype's visuals (folded in the closing task).

## Not in this change
Manual dragging of branches or frames and persisted layout (needs schema and outbox support, see the prototype's "Not built"), a hidden list mirroring the tree, folding of long chains that end in a fork, persisting filter or camera, offline (phase 4), any new endpoint. No new runtime dependency: the layout engine is a pure TypeScript port.

## Impact
- Frontend: `frontend/src/features/tree/**` (layout, graph, outline removal, forms, tests), `src/i18n/*`, `src/index.css`. The mock API and `model.ts` stay.
- Contract and backend, small and mandatory for the `tree` delta: `maxLength` of `title` 200 -> 20 on create/update group and node requests in `api/openapi.yaml`, the check `valid_title` in Flyway `V001` (edited in place, no deploy yet), request validation and tests. Task 0 in `tasks.md` (backend-dev). The frontend must not ship the 20-character field before it merges.
- Specs: `tree` and `tree-ui` deltas in this directory.
