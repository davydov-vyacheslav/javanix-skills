# tree-ui specification

Delivered by changes `tree-ui` and `tree-map` (both archived, phase 2): the radial tree map, node detail and editing, status flows, dependencies and deletion. The server rules are in the `tree` capability.

## Requirements

### Requirement: Radial tree map
The system SHALL show the signed-in user's tree at `/` as one radial map, the only view, always showing every branch, group and node in full: no Outline, no view toggle, no collapse or expand of branches or groups, and no counters such as "done of total". The root SHALL be the only circle, in the centre. Each branch (direct child of the root) SHALL be a name pill in its colour joined to the root by a plain line. Groups below a branch SHALL be dashed rectangular frames, nested to any depth, each with a caption pill on its top-left edge. Nodes SHALL be circles. The layout SHALL be deterministic and computed from the tree alone; siblings SHALL follow creation time, never a user-defined order, and no item SHALL be placed inside a frame that is not its ancestor.

#### Scenario: Branches and chains
- WHEN a tree has branch Sport with group Running holding the chain 5 km, 10 km, 21 km
- THEN the map shows the root with a Sport pill joined by a line, a Running frame with a caption, and three circles joined by arrows pointing to the next one

#### Scenario: Nested groups
- WHEN a group contains a group that contains a group
- THEN each is a frame inside its parent frame and none overlaps a frame that is not its ancestor or descendant

#### Scenario: No overview controls
- WHEN the tree screen is shown at any width
- THEN there is no Graph/Outline toggle, no collapse control and no count of finished nodes

#### Scenario: Same tree, same map
- WHEN the tree is reloaded without changes
- THEN every item has the same position

#### Scenario: Empty tree
- WHEN the user has no branches
- THEN the root and an "Add branch" call to action are shown instead of an empty map

### Requirement: Map connectors
Connectors SHALL be straight segments trimmed at node rings. A plain structure line (no arrow, branch colour) SHALL join the root to each branch pill and a pill to its first-level nodes and frames; nothing SHALL be drawn from a group frame to its members, and no connector SHALL join a non-root group to its entry nodes. A structure line to a frame SHALL be dropped when it would run through another frame or a node. A dependency between two nodes SHALL be an arrow from predecessor to successor with an arrowhead. Inside one group it SHALL be drawn in the branch colour, solid when the predecessor is done and dotted when it is not. Across groups or branches it SHALL be a dashed dark line that hops over every segment it crosses. A first-level node with a same-level predecessor SHALL be linked by that dependency arrow; any other first-level node SHALL get the structure line. Parallel segments that would overlap SHALL be shifted sideways into separate lanes.

#### Scenario: Structure lines have no arrow
- WHEN a branch pill is joined to the root and to a first-level node
- THEN both lines have no arrowhead

#### Scenario: Dependency arrow
- WHEN node A is the predecessor of node B in the same group
- THEN an arrow with an arrowhead at B joins them, solid if A is done and dotted if not

#### Scenario: Cross edge
- WHEN a node is the predecessor of a node in another group or branch
- THEN a dashed dark arrow joins them and hops over every line it crosses

#### Scenario: Parallel edges
- WHEN two dependency segments would lie on top of each other
- THEN they are drawn in separate lanes

#### Scenario: No group connectors
- WHEN a group below a branch has entry nodes
- THEN no line joins the group frame to those nodes

### Requirement: Map nodes and frames
A node SHALL be a circle whose status is shown by a glyph and shape, never by colour alone: `done` a filled circle with a check, `active` a thick ring with a halo, startable (`not_started` and every predecessor `done`) a hollow ring with a play triangle, locked (`not_started` with a predecessor not `done`) a thin grey ring with a padlock and grey label, `archived` a dashed grey ring with a cross and grey label. Locked and startable SHALL be derived on the client and never stored. A node's label SHALL be its full name wrapped at a space into at most two lines, never truncated. A label SHALL be shown only if it overlaps no other label and no node body, by priority (selected or focused, branch, active, group, startable, done, locked or archived); a hidden label SHALL NOT remove the item's accessible name. Branch pills and group captions SHALL be one line and take part in the same declutter. Colour belongs to the branch: pills, frame borders and tints, node rings and edges inside a branch use it, groups and nodes offer no colour control, and text on a tint SHALL use the foreground token. A selected frame SHALL have a solid foreground border.

#### Scenario: Statuses distinguishable without colour
- WHEN a tree has one node in each of the five visuals (done, active, startable, locked, archived)
- THEN each has a distinct glyph and ring style

#### Scenario: Locked versus startable
- WHEN a not-started node has a predecessor that is not done
- THEN it shows the padlock, the grey ring and a grey label, and when all predecessors are done it shows the play triangle on a hollow ring

#### Scenario: Long name
- WHEN a node is named "Advanced Kubernetes" (19 characters)
- THEN the label shows the whole name on two lines, or is hidden by the declutter, never cut with an ellipsis

#### Scenario: Inherited colour
- WHEN a branch has the colour teal
- THEN its pill, its frames and nodes use teal and offer no colour control

### Requirement: Map camera and filter
The map SHALL pan by drag, zoom between 0.12 and 3 by wheel, pinch and the +, - buttons, and fit to view on load and on the Fit button; view transitions SHALL be skipped under reduced motion. A row of branch filter chips (`All` plus one per branch with a swatch) SHALL be a filter, not a collapse: pressing a branch chip SHALL lay out and draw only that branch, hide every other branch and every cross link touching a hidden branch, and re-fit the view; pressing it again or `All` SHALL restore everything. Each chip SHALL be a button with `aria-pressed`, a check mark and accent fill when pressed, at least 44px high, the row scrolling horizontally, and focus SHALL stay on the chip after the layout changes. Pressing a chip, or any selection from outside the filter that targets an item of a hidden branch (a `Depends on`, `Unlocks` or `waiting for` row, a link in a delete or blocked report), SHALL reset the filter to `All`, select the item, centre or reveal it and announce the change in the status region; a map click cannot target a hidden item because hidden items are not drawn. A chip press SHALL close the panel of an item that the new filter hides, and SHALL re-fit the view even when an item is selected (only a page opened with a selection, or a jump out of a filter, centres on the item). A legend SHALL explain the node visuals, the line kinds and the frames. The map SHALL work from 360px width and every interactive target at the default zoom SHALL be at least 44px in both dimensions (a node's hit area grows to 44px on screen when zoomed out, capped at 30 world units).

#### Scenario: Filter to one branch
- WHEN the user presses the chip of branch Sport
- THEN only Sport and what is below it is shown, the view is re-fitted, the chip has `aria-pressed="true"` and focus stays on it

#### Scenario: Restore
- WHEN the pressed chip is pressed again, or `All` is pressed
- THEN every branch and every cross link is shown again

#### Scenario: Cross link to a hidden branch
- WHEN a filter hides the branch of one end of a cross-branch dependency
- THEN that dependency is not drawn

#### Scenario: Zoom limits
- WHEN the user zooms out or in repeatedly
- THEN the zoom stays between 0.12 and 3

#### Scenario: Deep link
- WHEN the page opens at `/?node=<id>`
- THEN all branches are shown, the node is selected, its detail is open and the map is centred on it

#### Scenario: Selection in a hidden branch
- WHEN a filter is active and the selected item belongs to a hidden branch
- THEN the panel is closed

#### Scenario: Jump to a hidden branch
- WHEN a filter is active and the user activates a panel row that leads to an item of a hidden branch
- THEN the filter becomes `All`, the item is selected and revealed, and the status region says all branches are shown

#### Scenario: Chip press with a selection
- WHEN an item of the pressed branch is selected and the user presses that branch's chip
- THEN the panel stays open and the view is re-fitted to the branch, not centred on the item

### Requirement: Map keyboard and screen reader access
The system SHALL let the user read and operate the whole tree without a pointer. The map SHALL have one tab stop (roving tabindex); every node, branch pill and frame caption SHALL be a button whose accessible name gives its name, path, status, predecessors and successors. Right SHALL move to the first child, Left toward the root, Up and Down to the neighbouring sibling in creation order, Enter or Space SHALL open the detail panel and focus its heading, Escape SHALL close it and return focus to the item, and `+`, `-`, `0` SHALL zoom and fit. Frames SHALL be reached through their caption pill. Outcomes SHALL be announced in a status region and failures in an alert. Because the Outline is removed, the detail panel with its `Depends on` and `Unlocks` lists (44px rows that jump to the item) and this keyboard navigation SHALL be the non-visual route to every item; there is no list overview of the whole tree. This is an accepted trade-off and an open accessibility risk (see Known gaps).

#### Scenario: One tab stop
- WHEN the user presses Tab into the map and again
- THEN focus enters one item of the map and then leaves the map

#### Scenario: Arrow navigation
- WHEN focus is on a node and the user presses Right
- THEN focus moves to its first child and the panel does not open until Enter

#### Scenario: Escape returns focus
- WHEN the panel opened from a node is closed with Escape
- THEN focus returns to that node

#### Scenario: Every item has a name
- WHEN a screen reader user lists the buttons of the map
- THEN every node and pill has an accessible name with its status and dependencies, even when its label is hidden by the declutter

#### Scenario: Jump through the panel
- WHEN the user activates a row of `Depends on` or `Unlocks` in the panel
- THEN that item is selected, focused and its detail is shown

### Requirement: Collision audit
The system SHALL count layout collisions (a node body or label on a connector it does not belong to, a label on another node body, a structure line through a frame that is not its target, and containment violations) as a developer aid only. After every layout it SHALL write the list with `console.info('layout collisions', ...)`; with the `?debug` URL flag it SHALL draw red rings on the nodes involved. Containment violations SHALL be zero for every test dataset. It SHALL show nothing to the user without the flag.

#### Scenario: Debug flag
- WHEN the page opens with `?debug=1` and a layout has collisions
- THEN the nodes involved have red rings

#### Scenario: No flag
- WHEN the page opens without the flag
- THEN no collision marking is drawn

#### Scenario: Containment
- WHEN the layout is computed for the Demo, Nesting and Worst case datasets
- THEN no item lies inside a frame that is not its ancestor and no two non-nested frames overlap

### Requirement: Overdue marker on the map
A node with a deadline in the past that is not closed SHALL carry a small marker on the map (a glyph, never colour alone) and SHALL include "overdue" in its `aria-label`; the panel SHALL show the deadline with the text "overdue" in warning ink.

#### Scenario: Overdue node
- WHEN a not closed node has a deadline before today in the user's timezone
- THEN the map shows the marker on that node and the panel shows the deadline marked "overdue"

#### Scenario: Closed node past its deadline
- WHEN a node is done or archived
- THEN no overdue marker is shown

### Requirement: Light and dark appearance with a branch palette
The system SHALL offer exactly eight branch colours (`red`, `orange`, `amber`, `green`, `teal`, `blue`, `purple`, `pink`), each defined for light and dark appearance and following `prefers-color-scheme`. Coloured strokes and swatches SHALL reach 3:1 against their background and text SHALL always use the foreground token.

#### Scenario: Dark mode
- WHEN the device appearance is dark
- THEN branch colours, status visuals and edges use the dark token values and keep their contrast

### Requirement: Node detail and editing
The system SHALL show a node's name, path, status, deadline, status dates, description (the node's `details`), and dependencies in a detail panel (side panel of 340px from 1024px width, bottom sheet with a peek and an expanded detent at 640px and below), opened by selecting a node, a name pill, the empty area of a group frame or the root, and SHALL let the user edit name, deadline and description, sending the node's version. The name field SHALL have maxlength 20 and a live counter (n/20); the description is a textarea with a counter up to 10000. Groups and branches SHALL offer name editing, adding a node and adding a subgroup, and have no description; branches also offer colour. A version conflict SHALL keep the user's input, refresh the node and say it changed elsewhere. New items SHALL carry client-generated ids.

#### Scenario: Edit description
- WHEN the user changes the description text and saves
- THEN the panel shows the saved text and the tree is refreshed

#### Scenario: Name counter
- WHEN the user types in the name field of a create or edit dialog
- THEN the counter shows the length out of 20 and the field accepts no more than 20 characters

#### Scenario: Group has no description
- WHEN the user opens the edit dialog of a group or branch
- THEN there is a name field and no description field

#### Scenario: Version conflict
- WHEN the server answers a save with a version conflict
- THEN the form keeps the typed values, the latest server values load and a "changed elsewhere" message is shown

#### Scenario: Create a node
- WHEN the user adds a node to a group with a name and no predecessors
- THEN a circle for the node appears inside that group's frame

#### Scenario: Double submit
- WHEN the user submits a creation dialog twice
- THEN both requests carry the same id and one node results

### Requirement: Status transitions
The system SHALL offer only legal transitions: Start for `not_started`, Done and Archive for `active`, none for closed nodes. Each transition SHALL offer an optional date defaulting to today in the user's timezone, not later than today and, for closing, not earlier than the start date. Start SHALL be disabled with the names of unfinished predecessors while any exist. Server problem codes SHALL be shown translated.

#### Scenario: Start blocked
- WHEN a node has a predecessor that is not done
- THEN Start is disabled and the reason names that predecessor

#### Scenario: Complete with a past date
- WHEN the user completes an active node choosing yesterday
- THEN the node becomes done with that date

#### Scenario: Date refused
- WHEN the server answers `invalid_date`
- THEN the dialog stays open with the translated message and the node is unchanged

#### Scenario: Closed node
- WHEN a node is done or archived
- THEN no status action is offered and a note says closed nodes cannot be reopened

### Requirement: Archive blocked by successors
When archiving an active node that has successors, the system SHALL change nothing and SHALL list the successors with two choices per successor: delete it (through the delete flow) or rewire it (opening its dependency list on the edge from this node). It SHALL NOT remove edges automatically.

#### Scenario: Blocked archive
- WHEN the user archives an active node with two successors
- THEN a dialog lists both by title with Delete and Rewire actions and the node stays active

#### Scenario: Rewire then archive
- WHEN the user gives each successor another predecessor, removes the edges from this node and archives again
- THEN the archive succeeds

#### Scenario: Delete a successor
- WHEN the user chooses Delete for a successor and confirms
- THEN the successor and its dependents are removed under the usual rules and the archive can be retried

### Requirement: Correcting status dates
The system SHALL let the user edit the started, done and archived dates of a closed node under the same date rules, without changing its status or edges.

#### Scenario: Earlier completion date
- WHEN the user moves the done date of a done node to an earlier valid date
- THEN the new date is shown and the status is unchanged

#### Scenario: Before start
- WHEN the chosen done date precedes the started date
- THEN the dialog shows the translated `invalid_date` message

### Requirement: Dependency management
The system SHALL list a node's dependencies (`Depends on`) and dependents (`Unlocks`) in the panel, SHALL let the user add either through a searchable picker grouped by branch and remove existing ones. Removal SHALL be disabled with a reason when the edge is the successor's only incoming edge or joins two closed nodes. Server refusals (`would_create_cycle`, `edge_violates_invariant`, `last_incoming_edge`) SHALL be shown translated in context. Rewiring SHALL be two explicit steps: add the new edge, then remove the old one.

#### Scenario: Add a dependency
- WHEN the user picks node A in "Add dependency" of node B
- THEN A appears under B's `Depends on` and the map draws an arrow from A to B

#### Scenario: Cycle
- WHEN the server answers `would_create_cycle`
- THEN the picker stays open and shows the translated message

#### Scenario: Last incoming edge
- WHEN a node has exactly one incoming edge
- THEN its Remove action is disabled with the reason "Add another dependency first"

#### Scenario: Picker excludes impossible choices
- WHEN the picker opens for node B
- THEN B itself and archived nodes are not offered as predecessors

### Requirement: Deleting items
The system SHALL support deleting one item (node or group; branches through their own panel) in one atomic request, from the detail panel; there is no multi-select mode. Before confirming, the system SHALL preview the item and the further items that go with it (dependents, group contents) and SHALL send `recursive` only when the preview contains such items and the user confirmed. On `subtree_has_outside_edges` it SHALL report each blocking link with an Open button for the outside end and state that nothing was deleted. The root SHALL never be offered.

#### Scenario: Leaf node
- WHEN the user deletes a node without successors
- THEN a plain confirmation is shown and the node disappears

#### Scenario: Recursive preview
- WHEN the user deletes a node with three dependents
- THEN the dialog says "and 3 more that depend on it" and confirming sends `recursive=true`

#### Scenario: Outside edges report
- WHEN the server answers `subtree_has_outside_edges`
- THEN the dialog lists each blocking link as predecessor -> successor with Open buttons and says nothing was deleted

#### Scenario: No multi-select
- WHEN the user looks for a way to delete several items at once
- THEN none is offered on the map (each item is deleted from its own panel)

### Requirement: Branch management at the root
The system SHALL let the user add, rename, recolour and delete branches on the tree screen, at the root and through a branch's panel. The colour picker SHALL be a radio group of the eight colours with translated names, and a new branch SHALL preselect the first colour no other branch uses. Deleting a non-empty branch SHALL use the delete flow and its preview.

#### Scenario: Add a branch
- WHEN the user adds a branch named Sport with the colour blue
- THEN a Sport pill joined to the root appears in blue

#### Scenario: Recolour
- WHEN the user changes a branch to green
- THEN the branch and everything below it are shown in green

#### Scenario: Delete a branch
- WHEN the user deletes a branch containing 12 items
- THEN the dialog says 12 items will be deleted and requires confirmation

#### Scenario: Colour on a non-branch
- WHEN the user opens the panel of a group below a branch
- THEN there is no colour action

### Requirement: Translated server errors
The system SHALL translate every tree problem code (`invalid_transition`, `predecessors_not_done`, `has_successors`, `edge_violates_invariant`, `would_create_cycle`, `last_incoming_edge`, `subtree_has_outside_edges`, `invalid_date`, version conflict, `validation`, `not_found`) into en, ru and uk, SHALL never show a raw code, and SHALL never translate user-entered titles or details.

#### Scenario: Russian user
- WHEN a user with the Russian locale triggers `would_create_cycle`
- THEN the message is shown in Russian

#### Scenario: Unknown code
- WHEN the server answers a code the client does not know
- THEN the generic translated message is shown

## Known gaps
Accepted deviations from the requirements above. Change `ux-rework` (package 2) supersedes the filter part of "Map camera and filter" and the panel requirements; its delta carries the current list, summarised here.
- No peek detent: below 1024px the detail is the existing modal sheet (up to 85% of the viewport height), not a peek plus expanded sheet; it also serves 640 to 1023px. Phone polish is deferred to the phase after deploy.
- The initial fit ignores the panel or sheet: the map is fitted to the whole viewport and only a selected item is revealed clear of the sheet.
- The branch list is a drawer below 1024px, a column from it; the camera glide is a CSS transform transition. The context menu is a plain popover (no typeahead). Long press, the Menu key and screen readers are tested in jsdom only, real devices are needed.
- Accessibility trade-off and open risk: the Outline was dropped, so there is no list overview of the whole tree for a screen reader user (the branch list, "Contains" lists, breadcrumbs, keyboard navigation and the panel's `Depends on` and `Unlocks` rows only). Re-open and add a visually hidden mirror list if testing with a screen reader fails.
