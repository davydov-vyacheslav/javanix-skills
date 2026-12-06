# Change: ux-rework

Rework of navigation, panels and graph editing of the tree screen. Opened 2026-12-05 from the owner's list. Independent of the phase 3 deploy work.

## Decisions (owner, 2026-12-05)

- Going to an item on the map moves and zooms the camera to it and shows breadcrumbs. The map is not re-rooted.
- The left panel lists the branches as a flat list (no nested groups: too crowded on large trees). It replaces the branch filter chips.
- Connecting tasks: drag from a port of a node, as in draw.io (replaced 2026-12-06: drag from the node itself, no port).
- Reopen: `done` and `archived` go back to `active`, `started_on` is kept, `closed_on` is cleared.
- Terminal task (`done`, `archived`): its dates do not change (`terminal_node_frozen`); title, details and predecessors stay editable (owner correction: edges keep the old rules).
- Edge removal (owner, 2026-12-06): an edge between tasks is removed without conditions, closed ends included. The node left without an incoming edge gets its entry edge from the parent group back (it becomes an entry node); only the entry edge itself, as the last incoming edge, stays (`last_incoming_edge`). Replaces "edges between closed tasks are history".
- A terminal task with no started successors can be reopened (e.g. closed by accident); otherwise `reopen_blocked_by_successors`. Rules and scenarios: `specs/tree/spec.md`; `CLAUDE.md` updated accordingly (2026-12-05).

## Scope

Package 1 (done): favicon (`frontend/public/favicon.svg`, from the brand mark); deadline field hidden when editing a closed task. The overdue "!" badge already existed (map, panel).

Package 2: prototype of the new panels first (`docs/design/prototypes/`), then the left branch list, breadcrumbs to the parent, "contains" list one level down (root, branches, groups), context menus (right click, long press, "..." button, Menu key), icons instead of text buttons where fitting (aria-label and tooltip, 44px targets), no colour shown in branch/group view (only in the edit form), the "in progress" block on the root.

Package 3: create a successor inline (one atomic request: node plus edge, client UUIDs for both), drag from a port to connect, drop on empty space offers a new successor.

Package 4: login page background from a static client fixture of the sample tree (semi-transparent, `aria-hidden`).
