# tree-map: design

The prototype md is the reference for numbers and visuals and is not repeated here. This file records how it lands in the app and what is decided around it.

## Decisions
1. The map is the only view. No Outline, no toggle, no collapse, no counters. Rationale: owner decision; the radial layout always shows the whole tree and the filter chips narrow it to one branch.
2. Names are 1..20 characters for every item (root included: it is "Root", a translated system label, not stored user text on screen). The limit is enforced by contract, DB check and form. Long text is `details` (nodes only, 10000). Groups and branches have no `details` and no description: the contract already has no details on group requests, and this change does not add one. Rationale: the map shows the full name as the label, so it must be short.
3. Existing data: nothing is deployed, `V001` is edited in place; development databases are recreated. If a title over 20 characters ever existed, it would need a migration; none is needed now.
4. Layout is a pure function `layoutMap(tree, filter) -> MapLayout` in `features/tree/` (port of the prototype: grid per branch, orientation search, packing around the root, circular order search, collision pass). It returns positions, frames, connectors (with lanes and hops), label boxes and the collision list. No React, no DOM, no timers, deterministic for the same input (creation time with id as tiebreak).
5. Rendering is inline SVG in React (no graph library, no canvas). Camera (pan, zoom 0.12..3, fit) is a transform on one group. Label and pill declutter runs on zoom change over the already computed boxes.
6. Derived state stays on the client: `locked` = not_started with a predecessor not done; `startable` = not_started with all predecessors done. Never stored, never sent. The server remains the authority for transitions (`predecessors_not_done`).
7. The detail panel, status dialogs, dependency picker, delete flow, archive-blocked flow and date correction are unchanged in behaviour; only their entry point changes from card/outline row to map selection. Panel actions are real here (the prototype's are mocks).
8. Deep link `/?node=<id>` / `?group=<id>`: opens with filter All, selects the item, opens the panel and centres it. Selection is mirrored in the URL as before. Filter and camera are not persisted (prototype open question 5: per session only).

## Performance and caching
The prototype layout for 5 branches evaluates 120 circular orders times 40 child-order combinations per branch and may take hundreds of milliseconds. Decision: memoise the layout per (tree version fingerprint, filter) and compute it outside the render path (`useMemo` first). Moving it to a Web Worker is allowed only if the task-1 benchmark on the Worst case dataset exceeds 300 ms on a mid phone profile; the function stays pure so it can move. The layout must never run on a camera change.

## Accessibility: dropping the Outline
Trade-off: the Outline was the guaranteed non-visual route (every node in a list, with status and dependency sentence). The map gives each node and pill a button with a full `aria-label` (name, path, status, predecessors, successors), one tab stop with roving focus, and navigation by the layout tree. A screen reader user gets no overview of the whole tree; they reach everything by walking the tree and by the panel's `Depends on`/`Unlocks` jump rows. Accepted by the owner. Open risk, to be reviewed by ux-reviewer in task 4 and re-opened if testing with a screen reader fails: add a visually hidden real list mirroring the tree (prototype open question 1). Mitigations in scope: live region announcements for selection and outcomes, roles and names testable by role queries, reduced motion respected.

Keyboard model (from the prototype, differs in detail from the old "along edges"): Right to the first child, Left toward the root, Up/Down to the neighbouring sibling in creation order. "Child" and "parent" follow the layout tree (a node's layout parent is its first predecessor in its group, else its group), so a successor that is not the first child is reached by Down/Up among siblings, and a cross-group successor only through the panel list. Frames are reached through their name pill.

## Trade-offs
- Straight connectors with hops instead of routed curves: simple, deterministic, can still cross a node on long cross-group edges; the collision pass lists them (known limit).
- Greedy packing: fast and stable, not optimal; accepted.
- No persisted layout: the map reshuffles when the tree changes. Mitigation: deterministic order, camera not reset on a data refresh that does not change the fingerprint.
- Order is a layout choice only; navigation and data order remain creation order.

## Risks
- The prototype is desk-checked only and its audit was never run. Task 1 must run `containment` (must be 0) and record counts per dataset (Demo, Nesting, Worst case) in the task report and in the folded design doc.
- Russian and Ukrainian names are 20 to 30 percent wider than the declutter estimate: check with the `?ru` style dataset in tests and a manual pass.
- Label declutter hides labels at low zoom; a node without a visible label still has its `aria-label`.

## Open questions
1. DECIDED (owner): single delete only. Select mode for batch deletion is dropped from the map; the `Deleting items` requirement keeps the single-item flow (preview, `recursive`, outside-edge report); the batch API stays on the server and the batch UI can come later.
2. DECIDED (owner): "Add branch" lives in the root's panel (the root circle is selectable) and is the call to action of the empty tree.
3. DECIDED (owner): overdue gets a small marker on the node on the map (a glyph, not colour alone; the date and the text "overdue" stay in the panel and in the node's `aria-label`).
4. Prototype open questions 2 to 5 (phone overview, folding chains ending in a fork, stubs for dropped frame lines, persistence of filter/camera) stay open and are not implemented.

## Testing
- Unit: layout (determinism, owner's examples, chain folding, containment 0 on the three datasets, filter re-fit, lanes, hops), model selectors (locked/startable), declutter.
- Component with the mock API: chips (`aria-pressed`, All), selection and panel, keyboard map, forms with counter, empty state, deep link, filtered-out selection closes the panel.
- No pixel tests; visual check by the ui-designer against the prototype.

## Known deviations
- No peek detent. The bottom sheet below 1024px is the existing modal sheet (up to 85dvh), not the prototype's peek detent plus expanded sheet; the owner defers phone polish to the phase after deploy. It also serves 640 to 1023px, where the prototype had a side panel. The camera reveal treats the sheet as covering up to 85% of the viewport height, so a selected node is brought into the strip above it (below the chips) as far as that strip allows.
- Hidden-branch selection from the URL closes the panel. With a filter active, a selection coming from the URL that belongs to a hidden branch closes the panel; only selections made inside the app (panel rows, reports) reset the filter to `All`.
- Initial fit ignores the panel. The first fit uses the whole viewport; only a selected item is revealed clear of the panel or sheet.
- Accessibility trade-off and open risk of dropping the Outline: no list overview of the whole tree for a screen reader user; keyboard navigation and the panel's `Depends on` and `Unlocks` rows are the only route. Accepted by the owner; re-open (visually hidden mirror list) if screen reader testing fails.
