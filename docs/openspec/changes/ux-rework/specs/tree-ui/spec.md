# tree-ui specification (delta: ux-rework, package 2)

Navigation and panels of the tree screen. The branch filter chips are replaced by a flat branch list that moves the camera; the detail panel gets one layout for every kind of item; every item has a context menu fed by the same action list as the panel toolbar. Not in this delta (package 3 and on hold, see `proposal.md`): inline successor creation, linking by dragging from a task, selectable arrows, reopen, terminal task freezing, the login background.

## MODIFIED Requirements

### Requirement: Map camera and filter
The map SHALL pan by drag, zoom between 0.12 and 3 by wheel, pinch and the +, - buttons, and fit to view on load and on the Fit button; view transitions SHALL be skipped under reduced motion. There SHALL be no filter: every branch, group and node is always laid out and drawn, and no control hides part of the tree. A legend SHALL explain the node visuals, the line kinds and the frames. The map SHALL work from 360px width and every interactive target at the default zoom SHALL be at least 44px in both dimensions (a node's hit area grows to 44px on screen when zoomed out, capped at 30 world units).

#### Scenario: Zoom limits
- WHEN the user zooms out or in repeatedly
- THEN the zoom stays between 0.12 and 3

#### Scenario: Deep link
- WHEN the page opens at `/?node=<id>`
- THEN the node is selected, its detail is open and the map is centred on it

#### Scenario: No filter
- WHEN the tree screen is shown
- THEN there are no branch chips and no control that hides a branch

### Requirement: Node detail and editing
The system SHALL show an item in one detail panel (side panel of 340px from 1024px width, bottom sheet below), opened by selecting a node, a name pill, the empty area of a group frame or the root, with one layout for the root, a branch, a group and a task: a header with the kind icon (its name, root, branch, group or task, is the tooltip and the accessible name of the icon, `role="img"`; the kind is not written out in words, and a touch screen without hover has the accessible name and the shape only), the title (focused when the panel opens) and a close button (a 16px glyph in a 44px target); there is NO parent link (the breadcrumbs name the parent) and NO "..." button (the context menu is opened by right click, long press and the Menu key or Shift+F10 on a focused map item, anchored to that item); then a toolbar of the item's actions; then the body of its kind. The root, a branch and a group SHALL show a "Contains" list of their direct children, one level deeper, each row moving the camera to the child. A task SHALL show status, deadline (with the overdue marker), started, done and archived dates, description, and `Depends on` and `Unlocks` lists whose rows move the camera. The view of a branch or group SHALL NOT show its colour. The user SHALL be able to edit name, deadline and description of a task, sending its version, with a name field of maxlength 20 and a live counter (n/20) and a description textarea with a counter up to 10000. Groups and branches SHALL offer name editing, adding a task and adding a subgroup, and have no description; the edit form of a branch SHALL also hold its colour (the radio group of the branch palette), and the edit form of every other item SHALL NOT. A version conflict SHALL keep the user's input, refresh the node and say it changed elsewhere. New items SHALL carry client-generated ids.

#### Scenario: Branch view
- WHEN the user opens a branch that holds one group and one task
- THEN the panel lists those two as "Contains" and shows no colour

#### Scenario: No parent link
- WHEN the panel of 10 km (parent Running) is open
- THEN it has no parent link, and the crumb "Running" over the map selects Running and moves the camera

#### Scenario: Kind icon
- WHEN the panel of a branch is open
- THEN its header icon has the accessible name and tooltip "Branch" and the word is not repeated as text

#### Scenario: Colour in the edit form
- WHEN the user opens Edit on a branch
- THEN the form has the name and the eight colours, and saving sends the title, the colour and the version; the edit form of a group below a branch has no colour

#### Scenario: Edit description
- WHEN the user changes the description text and saves
- THEN the panel shows the saved text and the tree is refreshed

#### Scenario: Version conflict
- WHEN the server answers a save with a version conflict
- THEN the form keeps the typed values, the latest server values load and a "changed elsewhere" message is shown

### Requirement: Branch management at the root
The system SHALL let the user add, edit (name and colour) and delete branches on the tree screen, at the root and through a branch's panel or context menu. The colour picker SHALL be a radio group of the eight colours with translated names, and a new branch SHALL preselect the first colour no other branch uses. There is no separate "change colour" action. Deleting a non-empty branch SHALL use the delete flow and its preview.

#### Scenario: Add a branch
- WHEN the user adds a branch named Sport with the colour blue
- THEN a Sport pill joined to the root appears in blue

#### Scenario: Recolour
- WHEN the user changes a branch to green in its edit form
- THEN the branch and everything below it are shown in green

#### Scenario: Colour on a non-branch
- WHEN the user opens the edit form of a group below a branch
- THEN there is no colour field

### Requirement: Map keyboard and screen reader access
Unchanged except: the Menu key and Shift+F10 on a focused map item SHALL open its context menu (see "Context menus"), and "Because the Outline is removed" now reads: the branch list, the "Contains" lists, the breadcrumbs and the `Depends on` and `Unlocks` lists of the panel (44px rows that move the camera) with this keyboard navigation are the non-visual route to every item; there is still no list of the whole tree (see Known gaps).

## ADDED Requirements

### Requirement: Branch list
The branches SHALL be a flat list (no nested groups) that is the navigation of the widgets shell: from the shell gate (768 by 480) up, the sidebar holds the root as the topmost flat entry (tree icon, no count; it sends the camera to the whole map and is current while the screen is at the root), then one entry per branch (colour dot as the icon, the name, a count pill of active tasks whose spoken text gives the active and the overdue counts: never colour alone) followed by the Settings entry; there is no "Skill Tree" entry. An entry SHALL move the camera to the branch and select it exactly as before (the selection part only from 1024px, where the panel is a side panel); it SHALL NOT hide anything or re-root the map. The entry of the branch the selection or camera is in SHALL carry `aria-current="page"`; on `/settings` only Settings does, and an entry then opens the tree screen at that branch. The tree screen SHALL NOT have a branch column or its toggle in the shell. Where the shell is not shown (below 768 by 480) the list SHALL remain as before: a modal drawer from the left opened by a toggle button over the map (a 224px column from 1024px width), with a close button, Escape and the scrim, a row moving the camera and closing the drawer without opening the sheet. Never two branch menus at once. The sidebar reads the tree through the cache of the tree screen (one request). The way back to the whole map SHALL be the root entry of the sidebar and the root crumb. In the collapsed rail the spoken counts are dropped (the widgets rail names an entry by its label only); the rail shows the colour dot.

#### Scenario: Counts
- WHEN branch Sport has one active task that is overdue and the sidebar is expanded
- THEN its entry is named "Sport 1 active, 1 overdue" (the fallback list rows: "Sport, 1 active, 1 overdue")

#### Scenario: Go to a branch
- WHEN the user presses the Sport row
- THEN the camera moves to Sport, Sport is selected, every other branch is still on the map and the status region says "Moved to Sport"

#### Scenario: Phone drawer
- WHEN the user opens the drawer on a phone and presses a row
- THEN the drawer closes, the camera moves, the breadcrumb bar shows the path and no sheet opens

### Requirement: Camera moves and breadcrumbs
Going to an item (a row of the branch list, a "Contains", "In progress", `Depends on` or `Unlocks` row, the parent link, a breadcrumb, a blocking link of a report) SHALL select it and move the camera to it with a glide that reduced motion turns off: the root shows the whole map, a branch or group fits its own content, a task is centred at no less than 0.8 zoom. The map SHALL NOT be re-rooted. While an item is selected, or after the camera was sent to one, a breadcrumb bar over the map (a `nav` named "Location") SHALL show root, branch, group and the item itself; every crumb but the last SHALL be a button that goes to that item and the last SHALL carry `aria-current="location"`. On a phone the bar SHALL show only the parent and the item. Each move SHALL be announced in the status region. A selection by clicking the map only reveals the item (the least pan), as before.

#### Scenario: Breadcrumbs
- WHEN the task 10 km in Running in Sport is selected
- THEN the bar shows Root, Sport, Running, 10 km, and pressing Sport selects Sport and moves the camera there

#### Scenario: Root crumb
- WHEN the user pressed Root after zooming in
- THEN the whole map is fitted

#### Scenario: No bar yet
- WHEN nothing was selected and the camera was not sent anywhere
- THEN there is no breadcrumb bar

### Requirement: Context menus and one action list
Every item (root, branch, group, task) SHALL have a context menu opened by right click, a long press with a finger (500ms; on a task that can start a link 700ms, see "Link by dragging from a task"; the release SHALL NOT select), and the Menu key or Shift+F10 on a focused map item. For each kind one action list SHALL feed both the menu and the panel toolbar: root, Add branch; branch and group, Add task, Add subgroup, Edit, Delete; task, Start (not started) or Done and Archive (active), Edit, Delete, Add dependency (choose an existing task as a predecessor), New dependent task (the last two sit in the dependency lists of the panel, not in its toolbar). Start SHALL be disabled with the names of unfinished predecessors. Deleting SHALL keep its confirmation dialog. The menu SHALL open at the pointer or under the focused item or button, inside the viewport, move focus to its first row, move between rows with the arrow keys, Home and End, close with Escape (without closing the panel or sheet around it), Tab or a press outside, return focus to where it came from, and have rows of 44px. Opening the menu of an item SHALL select that item exactly as a click does (selection ring, panel from 1024px, URL), and closing the menu SHALL keep the selection; an action chosen from the menu acts on that item. Below 1024px selecting would open the bottom sheet over the map, so there the item is only drawn with the selection ring while its menu is open; closing the menu without an action leaves nothing selected and no sheet opens. Focus returns to where it came from, not to the panel the selection opened.

#### Scenario: Right click on another item
- WHEN task 10 km is selected and the user right-clicks the Sport pill and chooses Edit
- THEN Sport is selected (ring, panel, URL), the Edit Sport dialog opens and Sport stays selected afterwards

#### Scenario: Phone
- WHEN a phone user long-presses Diction
- THEN its menu opens, Diction has the selection ring, no sheet opens and the URL is unchanged; Escape closes the menu and the ring goes

#### Scenario: Same actions
- WHEN the toolbar of an active task shows Done, Archive, Edit and Delete
- THEN its menu lists those and Add dependency and New dependent task

#### Scenario: Keyboard
- WHEN focus is on a node and the user presses the Menu key
- THEN the menu opens with focus on its first row, Escape closes it and focus is back on the node

#### Scenario: Long press
- WHEN the user holds a finger on a branch, group or the root for 500ms without moving
- THEN its menu opens and releasing the finger does not select the node

### Requirement: In progress on the root
The panel of the root SHALL list the active tasks of every branch under "In progress": overdue first, then by deadline (tasks without one last), then by name; each row SHALL show the name, its path and the deadline (with the overdue marker and text) and SHALL go to the task. With none it SHALL say so.

#### Scenario: Order
- WHEN 10 km is active and overdue and Diction is active with a later deadline
- THEN the list is 10 km, then Diction

### Requirement: Icon actions
Actions of a panel SHALL be icon-only buttons of 44px with an accessible name and a tooltip (`title`), except the Add dependency and New dependent task buttons of the dependency lists, which keep icon plus text. Start, Done, Archive and Reopen are icon-only too (name and tooltip, 44px); the reason Reopen or Start is unavailable stays visible text in the panel. Buttons that add (add branch, task, subgroup, dependency, dependent) SHALL be green (`success` text, border and hover tint) and Delete red (`danger`), in the panel and in the context menu rows, with icon and label kept (data-tone `add` or `danger`). Every button, row and link of the panel, crumbs, branch list, picker and context menu SHALL change its background on hover (only under `hover: hover`) and when pressed, with the tokens of the design system. Removing a dependency and editing a date SHALL be icon-only too, keeping their descriptive names. Icons SHALL be inline SVG, decoration only.

#### Scenario: Names
- WHEN the panel of an active task is shown
- THEN Done, Archive, Edit, Delete and Close are buttons without text, each with its name as `aria-label` and `title`, there is no "More actions" button, and Delete is red and the add buttons green

### Requirement: Create a successor
"New dependent task" (the former "Add dependent") of a task that is not archived SHALL always create a new task: it opens the form directly, with no list of existing tasks and no choice. The form SHALL ask for a name (1 to 20 characters, the name field of every item) and send one request that creates the task with the source as its only predecessor, in the source's group, `not_started`, with a client id kept until the task exists. The primary button "Create" SHALL create the task, announce "<title> created" and CLOSE the dialog; the selection stays as it was (as for every other created item). The secondary button "Create and add next" SHALL create, announce, and keep the dialog open with the new task as the next source and an empty name field, listing what was added in this session ("Added: ..."); "Cancel" closes it. On an error the dialog SHALL stay on the same source, show the translated code and keep the typed name. An archived task SHALL not offer it (menu, toolbar, panel). "Add dependency" SHALL remain the way to choose an existing task as a predecessor (a searchable list, the keyboard and screen reader way to link existing tasks); the list has no "create" button.

#### Scenario: A chain in a row
- WHEN the user creates "2 dan" after "1 dan" with "Create and add next" and then types "3 dan"
- THEN "3 dan" has "2 dan" as its predecessor and the dialog title names "2 dan" before the second name is typed

#### Scenario: Create closes
- WHEN the user types "2 dan" and presses "Create"
- THEN one request is sent, "2 dan created" is announced and the dialog is closed

#### Scenario: Create only
- WHEN the user chooses New dependent task from the panel or the menu
- THEN the dialog "New task after <title>" opens at once and no list of tasks is shown

#### Scenario: Refused
- WHEN the server answers `edge_violates_invariant` or `limit_reached`
- THEN the message is shown in the dialog in the user's language, nothing is added to the list, and a retry sends the same id

### Requirement: Link by dragging from a task
A task that is not archived SHALL be the start of a link drag from the task itself; there is no port or any other visible handle. With a mouse or pen, pressing on the task and moving past 6px SHALL start the link (the map SHALL NOT pan; a drag that starts on the background pans; a click without that movement selects as before; only the primary button). With a finger, a press-and-hold of 400ms without moving SHALL arm the link (the task's ring pulses, a static ring under reduced motion) and the next drag past 6px SHALL be the link; a swipe that starts earlier keeps panning the map, and holding on without moving until 700ms opens the context menu instead. The drag SHALL draw an arrow from the task to the pointer (snapped to the task under it when valid), mark the tasks the link can go to and dim the others. The rules used for that are only: tasks, not itself, no repeat, no loop, not from an archived task; the server stays the authority. Dropping on a valid task SHALL create the edge and announce it; on a task that cannot be linked SHALL send nothing and say so; on empty space SHALL open the new-task form bound to the source and create nothing by itself; a drop on the source, Escape and a cancelled pointer SHALL do nothing. A refusal by the server SHALL show its translated code in an alert on the map with a dismiss button, dismissed also by the next pointer press. Discoverability is quiet: tasks that can start a link show a grab cursor on a pointer device and the tooltip "Drag to another task to link", and the map hint says so.

#### Scenario: Drop on a task
- WHEN the user drags from Diction (not selected) and releases on B1
- THEN one edge Diction to B1 is requested, "Dependency added" is announced and nothing was selected

#### Scenario: Click still selects, background still pans
- WHEN the user clicks a task without moving, or drags from the empty background
- THEN the task is selected, or the map pans and no link starts

#### Scenario: Touch
- WHEN a finger rests 400ms on Diction and then moves to B1 and lifts
- THEN the ring pulsed at 400ms and one edge Diction to B1 is requested; a quick swipe over Diction pans the map instead

#### Scenario: Cancel
- WHEN the user presses Escape during the drag and releases
- THEN nothing is requested and the selection stays

#### Scenario: Keyboard
- WHEN a keyboard or screen reader user wants a link
- THEN Add dependency (panel, menu, Menu key on a node) links an existing task, New dependent task creates one, and the map hint says so

### Requirement: Selectable dependency arrows
A dependency arrow between two tasks SHALL be selectable: a click or tap on it (an invisible stroke 44 screen px wide at any zoom, drawn under the tasks so it does not take their clicks) selects it, draws it highlighted with a handle at each end, and shows its panel; the selection is kept in the URL as `?edge=<predecessorId>,<successorId>` (an edge has no id) and restored on a reload, an edge that does not exist is ignored. Selecting an item deselects the edge and selecting an edge deselects the item. The arrow is a button named "From A to B" that is not a tab stop (the map keeps one tab stop): Enter or Space on a focused arrow selects it, and every row of `Depends on` and `Unlocks` has a button "Open dependency from A to B" that selects the edge. The panel (a side panel from 1024px, a sheet below) SHALL show the title "From A to B" with the dependency icon (named Dependency), a Delete button (red) and the two tasks as links that select the task and move the camera (From, To; status shown). The client SHALL NOT block a removal in advance (no disabled Delete, no reason text, also in the `Depends on` and `Unlocks` rows): the server answers. Delete SHALL ask for confirmation in a dialog; the server's refusals (`last_incoming_edge`, `edge_violates_invariant`, others) SHALL show translated in that dialog, which stays open; on success the removal is announced and the selection cleared. The arrow has a context menu (right click, long press 500ms, Menu key or Shift+F10 on a focused arrow, the same keys from the selected edge's panel) showing only an information row "From A to B" (text, `role="presentation"`, not an item and not focusable as an action: arrow keys and initial focus go to the actions) above Delete…, with no go-to actions (the panel's From and To links are the way to the ends); opening it selects the edge (below 1024px it only highlights it while the menu is open, like items).

#### Scenario: Select and restore
- WHEN the user clicks the arrow from 5 km to 10 km and reloads the page
- THEN the URL is `?edge=<5 km id>,<10 km id>`, the arrow is highlighted with two handles and the panel "From 5 km to 10 km" is open both times

#### Scenario: Delete refused
- WHEN the user confirms Delete and the server answers `last_incoming_edge`
- THEN the dialog stays open with the translated message and the edge is still there (the server may still answer it for an edge the UI does not show; the code stays translated)

#### Scenario: Between finished tasks
- WHEN the user deletes the edge between two done tasks
- THEN Delete is enabled, the request is sent and, on success, the edge is gone

### Requirement: Move an end of the selected arrow
The selected arrow SHALL show a small handle just inside each end (start and end; the handles exist only on the selected arrow). Dragging the end handle onto another task SHALL change pred->old into pred->new; dragging the start handle onto another task SHALL change old->succ into new->succ. It SHALL be done as the documented rewiring with the existing endpoints: the new edge is added first, then the old one removed. If the first request fails nothing changed and the translated error is shown on the map; if the second fails the edge just added SHALL be removed again (best effort) so no stray edge stays, and the translated error is shown. On success the selection SHALL follow the new edge and "Dependency now from A to B" is announced. The drag SHALL reuse the live arrow of the link drag (drawn from the pointer for the start handle), mark the tasks the new edge can go to (same client rules) and dim the others; the map SHALL NOT pan. A drop on the end the handle came from, on empty space, Escape and a cancelled pointer SHALL do nothing; a drop on a task that cannot take it sends nothing and says so. The server stays the authority.

#### Scenario: Order and compensation
- WHEN the end of 10 km -> B1 is dropped on Diction
- THEN `POST /edges` 10 km -> Diction is sent first, then `DELETE /edges/10 km/B1`, and if the delete is refused a third request deletes 10 km -> Diction

### Requirement: Reopen a finished task
A done or archived task SHALL offer "Reopen" (icon and text) in the panel toolbar and in the context menu, from the same action list. It SHALL ask no confirmation, send a transition to `active` without a date, and announce the result in the status region. While any successor is not `not_started` the action SHALL be disabled and the reason, naming those successors, SHALL be visible text in the panel (referenced by the button) and the tooltip of the menu row, not colour alone. If the server still refuses (409 `reopen_blocked_by_successors`) a dialog SHALL show the translated message and the blocking tasks.

#### Scenario: Reopen
- WHEN the user presses Reopen on a done task whose successors are all not started
- THEN `{"to":"active"}` is requested, "<title> reopened" is announced and the task shows Done and Archive again

#### Scenario: Blocked
- WHEN a successor of the task is active
- THEN Reopen is disabled and "Cannot reopen, already started: <names>" is shown

### Requirement: Dates of a finished task are read-only
The started, done and archived dates and the deadline of a done or archived task SHALL be shown as text without an edit control (the edit form keeps only title and notes), with a line saying Reopen is the way to correct them. The client SHALL NOT send a changed date or deadline for such a task; a 409 `terminal_node_frozen` shows its translated message.

#### Scenario: Read-only dates
- WHEN the panel of a done task is open
- THEN its dates have no edit button and the text points to Reopen

## REMOVED Requirements

The filter part of "Map camera and filter" (branch chips, `aria-pressed`, filter reset on a jump, the filter scenarios) and, from "Map nodes and frames" and "Map keyboard", nothing else. The separate "Change colour" action and dialog, the "Rename" label of a branch, and the colour row and "Tasks: n. Groups: n." line of the group view are gone.

## Known gaps (replaces the section of the spec when archived)
- No peek detent: below 1024px the detail is the modal sheet (up to 85% of the viewport height), also for 640 to 1023px. Phone polish is deferred. On a phone, going to an item through a panel link moves the camera under the open sheet; the drawer and the breadcrumbs are the ways to move without a sheet.
- The initial fit ignores the panel or sheet; a camera move reads the map size after the panel opened, but the glide itself is a CSS transform transition, not a flight along an arc.
- The branch menu is the shell sidebar: its count pill shows the active count only (the widgets badge is one number), overdue is spoken but not visible there, and the collapsed rail speaks neither count. The fallback list below the shell gate keeps both counts visible. A tree with no branch leaves only Settings in the sidebar; the header tree link is then the way back from settings.
- The context menu is a plain popover of buttons with arrow-key movement, no typeahead, and its height for placement is estimated from the row count. Long press, the Menu key and screen readers are tested in jsdom only; a real iOS and Android device is needed (long press on iOS does not fire `contextmenu`, the timer path is what runs).
- Accessibility trade-off and open risk: there is still no list of the whole tree for a screen reader user; the branch list, "Contains" lists, breadcrumbs and the dependency lists are the route. Re-open and add a visually hidden mirror list if testing with a screen reader fails.
- Dragging (from a task, and the ends of an arrow) and the touch press-and-hold are tested in jsdom with synthetic pointer events and fake timers (the camera is the identity there); real iOS and Android behaviour is unverified: the 400ms hold against the system's own long-press (Android fires `contextmenu` at about 500ms, which the map ignores while a link is armed and answers at 700ms instead), pointer capture, a finger covering the task, pinch not starting a link, the handles (28px targets) next to dense nodes, the 44px arrow stroke taking clicks near groups and frames, and a mouse seeing a wide invisible band around every arrow.
- Accessibility: dragging has no keyboard form; the keyboard and screen reader way to link existing tasks is Add dependency, and arrows can be selected and deleted through the `Depends on` and `Unlocks` rows ("Open dependency") or by Enter on a focused arrow, but an arrow's end cannot be moved without a pointer (delete and add instead). Arrows are named buttons that are not tab stops. The alert is `role="alert"`.
- Moving an end is not atomic on the server (two requests plus a compensating one); a failure of the compensating delete leaves the extra edge, which the error text does not mention. Dropping on a task that the new edge would make a loop or repeat is refused by the client rules before any request.
- Reopen is enabled by the cached tree; a stale tree is corrected by the server refusal dialog. Not tried on a real device.
- No client check of statuses (an active successor of an unfinished task and similar): the server refuses and the map shows its code.
