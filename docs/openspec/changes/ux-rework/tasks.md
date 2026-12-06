# Tasks: ux-rework

Spec delta: `specs/tree-ui/spec.md`. Owner decisions and the on-hold items: `proposal.md`. Nothing is committed by an agent.

## Package 1 (done)
- [x] Favicon from the brand mark; deadline field hidden when editing a closed task.

## Package 2 (implemented directly in code, no prototype, owner decision 2026-12-05)
- [x] Flat branch list (column from 1024px, drawer below) replacing the filter chips; a row moves the camera, no filter any more (the filter, `layoutRadial`'s filter argument and the remount per filter are deleted).
- [x] One panel layout for root, branch, group, task: parent link, kind icon, title, "..." menu, toolbar, "Contains" lists, no colour in the view.
- [x] Colour moves into the edit form of a branch; the separate colour dialog and action are deleted.
- [x] One action list per kind (`itemActions.ts`) shared by the toolbar and the context menu; dialogs live above the panel (`ItemDialogs.tsx`) so the menu can act on any item.
- [x] Context menus: right click, long press, "..." button, Menu key and Shift+F10 (`ItemMenu.tsx`).
- [x] Icons (`Icon.tsx`): icon-only buttons with name and tooltip, text kept on Start, Done, Archive and the add-dependency buttons.
- [x] "In progress" block on the root panel.
- [x] Camera moves to an item (root fits all, branch or group fits its content, task centres) and a breadcrumb bar (`Crumbs.tsx`).
- [x] i18n en, ru, uk; Vitest (`TreeNav.test.tsx`, adapted `TreePage`, `TreeBranches`, `TreePhone`, `layout`).
- [x] Branches in the shell sidebar instead of the "Skill Tree" entry and the column (owner, 2026-12-06): `Shell.tsx` builds the entries from the tree cache; `tree/branchNav.ts` is the channel (a go request from the sidebar, the current branch from the screen); the column and its toggle only remain below the shell gate; the root is the topmost flat sidebar entry and returns to the whole map (the header icon link was dropped as a duplicate, 2026-12-06). Tests in `TreeNav.test.tsx` and `Shell.test.tsx`.
- [ ] Real devices: long press and the Menu key, the drawer and the breadcrumb bar on a phone, screen reader pass over the list, menu and crumbs (after the first deploy).
- [ ] ux-reviewer pass on the new panels (the owner skipped the prototype review).

## Package 3 frontend (implemented directly in code)
Superseded 2026-12-06 (see "Arrows, menus and links" at the end): the picker's "Create a new task" and the port are gone; a link starts by dragging from the task, and the two open items below are replaced by the ones there.
- [x] Create a successor inline: "Add dependent" keeps the picker and gains "Create a new task"; the form (`SuccessorDialog.tsx`, name only, like the create form) sends one `POST /nodes` (client id, `parentId` of the source, `predecessorIds: [source]`), closes on "Create" (changed 2026-12-06; "Create and add next" keeps it open with the new task as the next source, "Added: ..." line, field cleared), the id is kept until the task exists. Not offered for an archived task (action and panel button are absent).
- [x] Drag from a port (`connect.ts`, `MapScene` port, `MapCanvas` pointer handling): the port of the selected task (hover and focus on a mouse too), live arrow, valid targets ringed and invalid ones dimmed (`canConnect`: tasks only, not itself, not from an archived task, no repeat, no loop), drop on a task sends `POST /edges`, drop on empty space opens the new-task form bound to the source, Escape and pointer cancel stop it; a tap on the port opens the picker. Refusals (server code or the client rule) show in a dismissable alert on the map, translated.
- [x] i18n en, ru, uk; Vitest `connect.test.ts`, `TreeConnect.test.tsx`, `TreeSuccessor.test.tsx`.
- [ ] Real devices: drag from the port on iOS and Android (touch-none map, pointer capture, a finger covering the port), pinch not starting a link, the port size next to dense nodes, the live arrow on a zoomed map (after the first deploy).
- [ ] ux-reviewer pass on the port affordance (always visible on the selected task only; unselected tasks need a tap first on a phone).

## Package 3 backend (done: no contract change was needed)
- [x] `POST /nodes` already is the atomic "node plus edge" operation: `id` is a client UUID, `predecessorIds` replaces the entry edge, one transaction under the tree lock, idempotent by node id, `edge_violates_invariant` for an archived predecessor, `limit_reached`, 404 for a foreign predecessor. The client sends `parentId` = the predecessor's `parentId` and `predecessorIds: [predecessor]`. A dedicated operation or a second field would duplicate it; edges have no ids of their own (the pair is the key), so there is nothing else to generate.
- [x] Spec delta `specs/tree/spec.md` (scenarios only); tests `ItemApiTests.successorChainIsTypedNodeByNodeEachWithOneEdge` and `rejectedSuccessorLeavesNoNodeBehind` added to the existing coverage (archived predecessor and no node left: `EdgeApiTests`; limits: `LimitsTests`; foreign predecessor: `ItemApiTests`).

## Package 4 (login background, implemented)
- [x] Static fixture `features/tree/sampleTree.ts` mirroring the backend `SampleTreeListener` (titles, structure, edges, statuses, creation order; no dates; kept in step by hand, not generated); shape guarded by `sampleTree.test.ts` (one root, four branches, titles 1 to 20, edges between existing items, entry edges, edge invariant, 30 items and 19 tasks).
- [x] `features/identity/SamplePreview.tsx`: the real `MapScene` and `BranchList` over `buildModel(SAMPLE_TREE)`, laid out and fitted once with `fitCam` for a fixed 1200x760 size and scaled by the svg (`slice`, no scroll); no camera, handlers, selection or network. The wrapper is `aria-hidden`, `inert`, `pointer-events-none`, `select-none`, opacity 0.3 with a 2px blur (no blur under reduced motion, hidden under `prefers-reduced-transparency`). The branch list shows from 1024px; a phone shows the map only.
- [x] `LoginPage` loads it with `React.lazy` and `Suspense fallback={null}` (own 2.5 kB chunk, not preloaded; the plain page is the fallback) and the sign-in text and button now sit in an opaque `bg-surface` card, so their contrast is the one of the design tokens on `--surface` in both themes whatever the picture does.
- [x] No auth change, no new string, no inline script or style markup (the scene is SVG attributes and a transform attribute, as on the tree screen); signed-in screens untouched.
- [x] Vitest: `App.test.tsx` (preview hidden from the accessibility tree, only the sign-in link exposed, the only request is `GET /me`), `sampleTree.test.ts`.
- [ ] Real devices and both themes by eye: the look of the faded picture, blur cost on an old phone, and the card against a busy picture (the contrast is by tokens, not measured on the rendered page).

## Package 4 rules, backend (done)
- [x] Reopen through the existing `POST /nodes/{id}/transitions` with `to: active` on a `done` or `archived` node (no new enum value); `reopen_blocked_by_successors` (409, `itemIds` = started successors); `started_on` kept, `closed_on` cleared; a `date` in the request is 400.
- [x] Freeze of the dates of terminal nodes: `terminal_node_frozen` (409) for a changed deadline or date in `PATCH /nodes/{id}` (was 400 `validation` for the deadline). Edges are untouched (owner correction).
- [x] `CLAUDE.md` rules updated; spec delta `specs/tree/spec.md`; tests `ReopenApiTests`, `ItemEntityTests`, adapted `TransitionApiTests`.
- [x] Frontend: see "Package 4 rules, frontend".

## Package 4 rules, frontend (done)
- [x] "Reopen" in the shared action registry (`itemActions.ts`, icon `reopen`, icon plus text) for done and archived tasks, so the panel toolbar and the context menu share it. No confirmation: the request is sent when the `reopen` dialog kind opens (`ReopenDialog` in `StatusDialogs.tsx`), which renders nothing on success and announces "<title> reopened" in the live region.
- [x] Disabled while a successor is not `not_started` (client rule from the cached tree): the reason names the blocking successors, shown as a visible paragraph in the panel (`aria-describedby` on the button) and as the tooltip of the menu row. A 409 `reopen_blocked_by_successors` (race) opens the dialog with the translated message and the blocking tasks from `itemIds`.
- [x] The dates of a done or archived task are plain rows: the date-edit button, the `date` dialog kind, `DateField` and the `tree.dates.edit` and `tree.announce.dateUpdated` strings are deleted; `DateDialog` serves transitions only (its `required` prop went). The closed note now points to Reopen. The edit form already hides the deadline and sends only title, details and the stored deadline, never a date, so no path sends a changed date for a terminal task.
- [x] Codes `reopen_blocked_by_successors` and `terminal_node_frozen` in `problems.ts` and en, ru, uk; the Vitest mock mirrors the rules (reopen, `invalid_transition` out of a terminal status, `terminal_node_frozen`).
- [x] Tests in `TreeEdit.test.tsx` (reopen done and archived, disabled with names, race, context menu, read-only dates, frozen code); the "correcting dates" tests are gone with the feature.
- [ ] Real devices: nothing specific; the ux-reviewer pass of package 2 should include the Reopen button and its hint.

## Panel polish (owner feedback, 2026-12-06, implemented)
- [x] Kind icon of the panel header carries the kind name as `title` and accessible name (`role="img"`); the kind paragraph (and the root's description string) is gone. Touch has no hover: the accessible name and the shape remain.
- [x] Hover: the project had no hover rule anywhere (every control used only `bg-surface`), and `surface-2` and `accent-soft` were not exposed in `@theme`, so `bg-surface-2` would have generated nothing. Added the theme colours and `hover:` (Tailwind v4 gates it by `@media (hover: hover)`, like the widgets) plus `active:` to panel buttons, links and rows, crumbs, branch list, picker rows, the shared `buttonClass`, the sheet close button and the context menu rows.
- [x] "..." button and parent link removed from the panel header (and the panel's own menu state); the menu is the one of the tree screen, opened from the map. The close button is a 16px glyph, borderless, in the same 44px target.
- [x] Tones: `tone` on `Action` (`add` green, `danger` red) rendered by panel buttons and menu rows (`data-tone`); new `success` token pair in `index.css` and `design-system.md`.
- [x] Start, Done, Archive and Reopen icon-only (`Action.text` removed); the reopen reason paragraph stays.
- [ ] Real devices and both themes by eye: the tints and the hover on a mouse (jsdom cannot test hover; the built CSS was checked for the rules).

## Arrows, menus and links (owner feedback, 2026-12-06, implemented)
- [x] Opening an item's context menu selects it (wide: the same selection as a click, panel and URL; phone: the selection ring only while the menu is open, no sheet, nothing selected afterwards). Focus returns to the opener, not to the panel (`ItemMenu` takes `from`).
- [x] Selectable arrows: `?edge=<pred>,<succ>` in the URL (`useSelection`, `edgeKey`/`edgeOf` in `model.ts`), arrows are named buttons "From A to B" with a 44px invisible stroke (`edgeHitWidth`), drawn under the tasks; highlight with a halo; `EdgePanel.tsx` (From, To links, Delete with reason) on the shared `PanelFrame.tsx` (the chrome, `ActionButton`, `ItemLink`, `KindIcon` moved out of `DetailPanel`), `EdgeDeleteDialog.tsx`, `edgeActions.ts` (panel and menu, and the removal rule shared with the dependency rows), context menu with Go to start, Go to end, Delete. Keyboard: Enter or Space on a focused arrow (not a tab stop), "Open dependency" buttons on the dependency rows, Menu key from the panel.
- [x] Moving an end of the selected arrow: handles (`handlePoints`), `canRewire`, `rewirePlan`, `useMoveEdge` (add the new edge, remove the old, remove the new again if the second fails), live arrow reused (reversed for the start).
- [x] "Add dependent" renamed "New dependent task" and opens `SuccessorDialog` directly; the picker is for "Add dependency" only (`Dialog` kind `picker` lost `as`, `Picker` lost `onCreate`, strings `tree.picker.dependent`, `tree.picker.new` deleted).
- [x] The blue port is gone (element, tests, `tree.port.hint`); a link starts by dragging from the task (mouse: after 6px; touch: hold 400ms with a pulsing ring, `data-armed`; the menu of such a task opens at 700ms, other items at 500ms); tooltip "Drag to another task to link", grab cursor, map hint.
- [x] i18n en, ru, uk; Vitest `TreeEdges.test.tsx`, rewritten `TreeConnect.test.tsx`, `connect.test.ts`, `model.test.ts`, adapted `TreeNav`, `TreeEdit`, `TreeSuccessor`.
- [ ] Real devices: the touch hold against the system long-press, handle size next to dense nodes, the wide arrow band on a mouse, screen reader pass over the arrows and the edge panel (after the first deploy).
- [ ] ux-reviewer pass on arrows, handles and the hold-to-link cue.

## Edge removal without conditions (owner, 2026-12-06, backend done)
- [x] `TreeService.deleteEdge`: no closed-ends check (`EdgeRules.checkRemovable` deleted); the last incoming task edge is replaced by the entry edge from the parent group; removing the entry edge as the last incoming edge stays 409 `last_incoming_edge`. Contract: description only. Tests: `EdgeApiTests`, `ConcurrencyTests`, `EdgeRulesTests` adapted. Frontend: remove the "both tasks finished" and "last way in" reasons for task edges (`edgeActions.ts`, dependency rows, specs `tree-ui`); implicit entry edges are not shown, so `last_incoming_edge` can no longer appear from the UI.
- [x] Frontend done (2026-12-06): `edgeActions.ts` is only Delete (no client removal rule, no disabled reason in `EdgePanel` or the dependency rows; strings `tree.edge.reason.*` deleted; `model.incomingCount` deleted with its last user); `last_incoming_edge` and `edge_violates_invariant` stay translated in the delete dialog. The edge context menu shows an info row "From A to B" (`ItemMenu` prop `info`, `role="presentation"`) and Delete; Go to start and Go to end and their strings are gone. `SuccessorDialog`: "Create" closes, "Create and add next" keeps it open (strings `tree.successor.addNext`; `add` and `finish` deleted). Tests adapted in `TreeEdges`, `TreeEdit`, `TreeSuccessor`, `model`.
