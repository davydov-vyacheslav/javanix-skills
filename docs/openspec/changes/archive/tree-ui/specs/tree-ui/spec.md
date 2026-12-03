## ADDED Requirements

### Requirement: Tree screen
The system SHALL show the signed-in user's tree at `/` in two equivalent views, a graph and an outline, switchable at any time, with the choice remembered on the device. The graph SHALL draw each branch (direct child of the root) as a column, groups as nested boxes, nodes as cards and dependency edges between nodes as arrows, including edges across branches. Nodes of a group SHALL be arranged in layers following their edges; siblings and branches SHALL be ordered by creation time, never by a user-defined order.

#### Scenario: Branches and chains
- WHEN a tree has branch Sport with group Running holding the chain 5 km, 10 km, 21 km
- THEN the graph shows the Sport column, a Running box inside it, and three cards in successive layers joined by arrows pointing to the next card

#### Scenario: Cross-branch edge
- WHEN a node in one branch is the predecessor of a node in another
- THEN a dashed arrow joins the two cards and is raised when either is selected

#### Scenario: Empty tree
- WHEN the user has no branches
- THEN the screen shows an "Add branch" call to action instead of an empty graph

#### Scenario: View choice
- WHEN the user selects the outline and reloads
- THEN the outline is shown

### Requirement: Node card
Each node SHALL show its title, its status as an icon plus text, its deadline when set (marked "overdue" in text and warning ink when past and the node is not closed) and the date relevant to its status (started, done or archived). Status SHALL NOT be conveyed by colour alone. Groups and nodes below a branch SHALL use the branch colour read-only.

#### Scenario: Statuses distinguishable without colour
- WHEN a tree has one node in each of the four statuses
- THEN each card has a distinct icon shape, border style and status text

#### Scenario: Overdue
- WHEN an active node has a deadline before today in the user's timezone
- THEN the card shows the deadline with the text "overdue"

#### Scenario: Inherited colour
- WHEN a branch has the colour teal
- THEN its groups and nodes use teal and offer no colour control

### Requirement: Phone usability
The tree screen SHALL work from 360px width: the graph pans by native scrolling and zooms between 75% and 150% with buttons, branches are collapsible with only the first expanded by default below 1024px, the detail opens as a bottom sheet, and every interactive target at the default zoom is at least 44px in both dimensions.

#### Scenario: Collapsed branch
- WHEN a branch is collapsed
- THEN it is shown as a narrow strip with its title and node count, arrows to its nodes end on the strip with a count, and the state is remembered

#### Scenario: Deep link
- WHEN the page opens at `/?node=<id>` and the node's branch is collapsed
- THEN the branch expands, the node is selected and its detail is open

#### Scenario: Minimum zoom
- WHEN the user zooms out to the minimum
- THEN node cards remain at least 48px high on screen

### Requirement: Keyboard and screen reader access
The system SHALL let the user read and operate the whole tree without a pointer. The outline SHALL be a nested list in which each node is a button whose text gives status, dates and dependencies, with links to related nodes. The graph SHALL have one tab stop with arrow-key navigation along edges and between siblings, Enter or Space to open the detail, and Escape to close it and return focus. Outcomes SHALL be announced in a status region and failures in an alert.

#### Scenario: Outline reaches every node
- WHEN a screen reader user lists the buttons of the outline
- THEN every node appears once with its title, status and dependency sentence

#### Scenario: Arrow navigation
- WHEN focus is on a node and the user presses Down
- THEN focus moves to a successor, or to the next layer when there is none, and the detail does not open until Enter

#### Scenario: Escape returns focus
- WHEN the detail opened from a node is closed with Escape
- THEN focus returns to that node

### Requirement: Light and dark appearance with a branch palette
The system SHALL offer exactly eight branch colours (`red`, `orange`, `amber`, `green`, `teal`, `blue`, `purple`, `pink`), each defined for light and dark appearance and following `prefers-color-scheme`. Coloured strokes and swatches SHALL reach 3:1 against their background and text SHALL always use the foreground token.

#### Scenario: Dark mode
- WHEN the device appearance is dark
- THEN branch colours, status visuals and edges use the dark token values and keep their contrast

### Requirement: Node detail and editing
The system SHALL show a node's title, status, deadline, status dates, details and dependencies in a detail panel (side panel from 1024px, bottom sheet below) and SHALL let the user edit title, deadline and details, sending the node's version. A version conflict SHALL keep the user's input, refresh the node and say it changed elsewhere. Groups SHALL offer title editing, adding a node and adding a subgroup. New items SHALL carry client-generated ids.

#### Scenario: Edit details
- WHEN the user changes the details text and saves
- THEN the panel shows the saved text and the tree is refreshed

#### Scenario: Version conflict
- WHEN the server answers a save with a version conflict
- THEN the form keeps the typed values, the latest server values load and a "changed elsewhere" message is shown

#### Scenario: Create a node
- WHEN the user adds a node to a group with a title and no predecessors
- THEN a node appears in the first layer of that group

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
The system SHALL list a node's dependencies (`Depends on`) and dependents (`Unlocks`), SHALL let the user add either through a searchable picker grouped by branch and remove existing ones. Removal SHALL be disabled with a reason when the edge is the successor's only incoming edge or joins two closed nodes. Server refusals (`would_create_cycle`, `edge_violates_invariant`, `last_incoming_edge`) SHALL be shown translated in context. Rewiring SHALL be two explicit steps: add the new edge, then remove the old one.

#### Scenario: Add a dependency
- WHEN the user picks node A in "Add dependency" of node B
- THEN A appears under B's `Depends on` and the graph draws an arrow from A to B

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
The system SHALL support deleting one item, or several selected in Select mode, in one atomic request. Before confirming, the system SHALL preview the selected items and the further items that go with them (dependents, group contents) and SHALL send `recursive` only when the preview contains such items and the user confirmed. On `subtree_has_outside_edges` it SHALL report each blocking link with a way to open the outside item and SHALL state that nothing was deleted. The root SHALL NOT be offered for deletion.

#### Scenario: Leaf node
- WHEN the user deletes a node without successors
- THEN a plain confirmation is shown and the node disappears

#### Scenario: Recursive preview
- WHEN the user deletes a node with three dependents
- THEN the dialog says "and 3 more that depend on it" and confirming sends `recursive=true`

#### Scenario: Outside edges report
- WHEN the server answers `subtree_has_outside_edges`
- THEN the dialog lists each blocking link as predecessor -> successor with Open buttons and says nothing was deleted

#### Scenario: Batch
- WHEN the user selects four items in Select mode and confirms
- THEN one request deletes all four or, on failure, none are deleted and the message says so

### Requirement: Branch management at the root
The system SHALL let the user add, rename, recolour and delete branches on the tree screen, in both views. The colour picker SHALL be a radio group of the eight colours with translated names, and a new branch SHALL preselect the first colour no other branch uses. Deleting a non-empty branch SHALL use the delete flow and its preview.

#### Scenario: Add a branch
- WHEN the user adds a branch named Sport with the colour blue
- THEN a Sport column appears at the end in blue

#### Scenario: Recolour
- WHEN the user changes a branch to green
- THEN the branch and everything below it are shown in green

#### Scenario: Delete a branch
- WHEN the user deletes a branch containing 12 items
- THEN the dialog says 12 items will be deleted and requires confirmation

#### Scenario: Colour on a non-branch
- WHEN the user opens the menu of a group below a branch
- THEN there is no colour action

### Requirement: Translated server errors
The system SHALL translate every tree problem code (`invalid_transition`, `predecessors_not_done`, `has_successors`, `edge_violates_invariant`, `would_create_cycle`, `last_incoming_edge`, `subtree_has_outside_edges`, `invalid_date`, version conflict, `validation`, `not_found`) into en, ru and uk, SHALL never show a raw code, and SHALL never translate user-entered titles or details.

#### Scenario: Russian user
- WHEN a user with the Russian locale triggers `would_create_cycle`
- THEN the message is shown in Russian

#### Scenario: Unknown code
- WHEN the server answers a code the client does not know
- THEN the generic translated message is shown
