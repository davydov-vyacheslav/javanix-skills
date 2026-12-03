# Radial skill tree: implementation spec (prototype v6)

Prototype: `tree-radial.html` (one file, inline SVG and vanilla JS, no network). It is the reference for behaviour and visuals; the numbers below are the values it uses. Datasets: Demo (the real sample), Nesting (group in group in group, mixed groups, single-node and empty groups, 18 to 20 character names, links across branches), Worst case (6 branches, a 12-node chain, a 20-book reading list in nested groups). Prototype-only controls: dataset, cross links, Russian names, theme, legend. URL flags: `?set=demo|nest|worst`, `?ru=1`, `?theme=dark|light`, `?select=Name`, `?branch=Name` (start filtered), `?legend=1`, `?debug=1`, `?audit=1`.

Status: desk-checked only; nothing has been run by the author.

## Product rules the screen depends on

- Items: one root (the only circle), branches (direct children of the root), groups (any depth below a branch), nodes (completable). Siblings have no user order: they follow creation time.
- A name (title) of every item is at most 20 characters; the long text is the description (up to 10000 characters). No separate short label.
- Node status: not started, active, done, archived. "Locked" is not stored: a not-started node is locked while any predecessor is not done. Colour belongs to the branch; everything below inherits it.
- Dependencies are directed edges predecessor to successor. A group has no status and is not a node; membership is shown by its frame.
- No counters anywhere (no "done of total"). No collapse or expand: branches and groups are always fully shown. No Outline view; the map is the only view.

## Layout algorithm (deterministic, no physics)

Everything inside a branch is laid out on a grid in abstract coordinates: `a` along the ray (outward) and `c` across it. A branch is oriented to one of four world axes (east, south, west, north) and mapped to world coordinates (flip for west and north, swap for south and north). All constants in px at zoom 1.

1. Layout tree. A node's layout parent is its first predecessor in the same group; otherwise its group. Branches hang from the root, groups from their parent.
2. Node trees. A node sits above its successors, which sit side by side across it; a node with several successors forks and the parent is centred over its first and last child. A leaf is one 84 x 84 cell (pitch `P` = 84).
3. Long chains bend. A pure chain of more than 6 nodes that ends in a leaf is folded into columns of 4: column 0 runs outward, column 1 inward, column 2 outward (straight segments, 90 degree turns). A long chain that ends in a fork is not folded.
4. Group frames. A group's children (entry nodes as node blocks, subgroups as frames) flow in rows across the ray. A row is closed only when the next block would not fit: row limit 480 inside a group, 1100 at the first level of a branch (so groups sit beside their siblings and stack along the ray only when a row is full). Rows are stacked along the ray with a 12 px gap and centred. Frame = content + padding 14 (+8 on the side that is the world top edge, where the caption pill straddles the border), widened so the caption (6.6 px per character + 16) fits. A child frame is a block inside its parent's content box, so siblings and nested frames cannot overlap and a frame only ever contains its own descendants.
5. Branch block. The name pill (36 px along the ray, or its width + 20 when the ray is horizontal) at the inner end, centred across, then the content rows; no frame around a branch.
6. Child order and row width per branch and orientation. For each of 4 orientations the branch is laid out with 10 combinations (child order: creation, nodes first, frames first, small first, large first; row limit factor 1 or 0.7). Each layout is scored by collisions (below) and a small size term; the best combination is kept. This is how a node is moved off a line it does not belong to: it changes row, lane or position within its row. Order is a layout choice only; navigation order and data order stay creation order.
7. Packing around the root. Branches are placed largest first (item count). For a circular order of branches each branch has a natural angle (sectors proportional to size). For each branch, 24 candidate angles (every 15 degrees from the natural angle); the orientation follows the angle's nearest axis; the block centre is pushed outward in 16 px steps from 40 px to the first free spot (at least 64 px from the root, 26 px clear of every placed block). Candidate score = distance + up to 80 for turning away from the natural angle + 260 per crossing between a root connector and another block (either direction; a penalty, not a veto) + for every placed branch it is linked to by a cross-branch dependency: 0.12 per px of centre distance + 220 per link whose straight centre line would cross a third block. Fallback: parked at 3000 px. A run's total is the sum of its branch scores plus 0.4 times the larger side of the bounding box.
8. Circular order search. Up to 5 branches: all permutations (120 runs). More: creation order and a link-adjacency order (start at the most linked branch, always append the unvisited branch most linked to the last), each forwards and backwards in every rotation. The lowest total wins, so linked branches tend to be adjacent and the rotation is chosen by score.
9. Filter. With a branch chip pressed only that branch is laid out and drawn (alone, so it takes its best angle) and the view re-fits to it.

## Connectors

- All connectors are straight segments, trimmed at node rings. Structure (plain line, 1.6 px, branch colour at 70 percent, no arrow): root to each branch pill, pill to its first-level content (nodes and group frames). Nothing is drawn from a group frame to its members. A structure line to a frame is dropped when it would run through another frame or a node.
- Dependency (arrow, predecessor to successor): every edge between two nodes. Inside one group: 3 px in the branch colour, solid when the predecessor is done, dotted (`0.1 6`, round caps) when not. Across groups or branches: 2.25 px `fg`, dashes `10 6`, butt caps, arrowhead; it hops over every segment it crosses (8 px semicircle, drawn last; crossings within 34 px of an end ignored). One arrowhead marker per branch colour plus a neutral one.
- A first-level node with a same-level predecessor is linked by that dependency arrow; any other first-level node gets the structure line, even when it also has a cross-group predecessor.
- Parallel segments that would lie on top of each other (parallel within about 3 degrees, within 3.5 px, overlapping more than 6 px) are shifted sideways into free lanes of 6, -6, 12, -12, 18, -18 px.

## Collision pass (used by the layout and by the debug tools)

A collision is: a node body (radius 17, active 22) or its label box on a connector it does not belong to; a label box on another node body; a structure line through a frame that is not its target. The layout counts them for every candidate in step 6 (weight 100 for the first two, 40 for the third) and keeps the best candidate. What remains (typically long cross-group dependencies and some very wide forks) is listed: `console.info('layout collisions', ...)` after every layout, red rings on the nodes with `?debug=1`, and `window.__proto.audit()` (or `?audit=1`) returns counts per dataset: `nodeOnEdge`, `labelOnNode`, `lineThroughFrame`, `containment` (any item inside a frame that is not its ancestor, or two non-nested frames overlapping; must be 0). The prototype author has not run it, so no counts are recorded here.

## Visuals

| item | look |
|---|---|
| root | the only circle: r28, surface fill, 2.5 px ring, "Root" |
| branch | name pill: surface fill, 1.5 px border in the branch colour, 11 px text, constant on screen; always shown |
| group | fine dashed frame (1 px, dash `3 3`, 55 percent of the branch colour), very light tint (about 8 percent, +2.5 per nesting level), radius 8, name pill on the top-left edge; selected: solid 2.5 px `fg` border |
| done | r16 filled in the branch colour, check |
| active | thick 4.5 px ring plus a thin halo ring, surface fill |
| startable (not started, all predecessors done) | hollow ring 2 px, play triangle |
| locked | thin grey ring, padlock, grey label |
| archived | dashed grey ring, cross, grey label |

Status is never carried by colour alone (glyph and shape differ). Node labels show the full name, wrapped at a space into at most two lines of about 10 characters, 11 px constant on screen, with a background halo. A label is shown only if it overlaps no other label and no node body (greedy, priority: selected or focused, branch, active, group, startable, done, locked or archived); lines under labels are acceptable. Pills are one line (up to 20 characters wide) and take part in the same declutter. Tint and borders use the eight branch colour tokens with light and dark values; dark mode follows `prefers-color-scheme`.

## Interactions

- Pan (drag), zoom (wheel, pinch, +, -, Fit button; 0.12 to 3). Initial and filter view: fit.
- Branch chips (top overlay, 44 px high, horizontally scrollable): `All` plus one per branch with a rounded swatch. They are a filter: pressing a chip shows only that branch (its root line, frames, nodes) and hides every other branch and every cross link that touches a hidden branch, then re-fits; pressing it again or `All` restores everything. State: `aria-pressed` on each chip, a check mark and accent fill on the pressed one, keyboard operable (they are buttons; focus stays on the chip after the layout changes). Selecting something in a hidden branch closes the panel.
- Tap or click a node, a name pill, or the empty area of a group frame to select it and open the panel (side panel 340 px, bottom sheet at 640 px and below with a peek and an expanded detent). Panel: name, path, status with the legal actions (Start disabled with the reason while locked; Done and Archive when active; Archive disabled while a successor exists), dates, deadline, description, `Depends on` and `Unlocks` lists as 44 px rows that jump to the item, Add, Edit, Delete. Groups and branches: Add node, Add group, Edit, Colour (branch), Delete. Edit form: Name (maxlength 20, live counter, preview of the wrapped label) and Description (textarea, 10000 counter). Actions are mocks.
- Keyboard: one tab stop (roving tabindex) on the map; Right to the first child, Left toward the root, Up and Down to the neighbouring sibling (creation order), Enter or Space opens the panel and focuses its heading, Esc closes and returns focus, `+`, `-`, `0` zoom. Frames are reached through their name pill.

## Accessibility

- Every node and pill is a button with a full `aria-label` (name, path, status, predecessors, successors); chips expose `aria-pressed`; 44 px targets (the hit area of a node grows to 44 px on screen when zoomed out, capped at 30 world units); safe areas respected; colour contrast follows the design-system tokens (non-text 3:1 for rings and lines).
- There is no list view. The replacement is keyboard navigation along the tree plus the panel's dependency lists, which gives no overview of the whole tree to a screen reader user. Open question below.
- Reduced motion: view transitions are skipped.
- Strings: names at most 20 characters; Russian names run about 20 to 30 percent wider than the 6.4 px per character used for label collision estimates, so the Russian toggle is the check; labels wrap to two lines instead of truncating.

## Not built, and what it would take

Manual dragging of branches (or frames) needs persisted positions: nullable per-item `layout_dx`, `layout_dy`, `layout_orientation` (or a per-user layout JSON), an idempotent write (client UUID, last write wins), offline outbox support, a reset-layout action, collision handling on drop (reuse the rectangle test, snap to the nearest free spot), a keyboard alternative, and a rule for content growing into a pinned neighbour. Per-frame pins need the row flow to treat a pinned item as fixed and re-flow the rest. Free node dragging replaces the row flow with stored coordinates and is not recommended.

## What changes versus the current design-system Tree section

- The column and card graph is replaced by a central root with branch pills and dashed group frames; cards become circular nodes with a name under them.
- Branch colour moves to the pill, frame border, tint, node rings and edges. No counters, no collapse, no Outline.
- Straight connectors; every dependency has an arrow; structure lines are plain; cross dependencies are dark dashes with hops.
- Status as node glyphs (adds the derived locked state).
- Zoom 0.12 to 3 with label declutter instead of 0.75 to 1.5; branch chips become a filter.

## Known limits

Packing is greedy (largest first) and judges links on block rectangles, not exact node positions. Long dependency arrows can still cross nodes (listed by the collision pass, hops only cover lines). A frame that has no structure line (dropped because it would cross a block) is attached to its branch only by position. Layout for 5 branches evaluates 120 circular orders and 40 child-order and width combinations per branch, which may take a few hundred milliseconds; it should move to a worker or be cached per tree version in the real app. A long chain ending in a fork is not folded.

## Open questions

1. No list alternative to the map: add a visually hidden real list mirroring the tree for assistive technology, or accept keyboard plus panel only?
2. Phone overview shows pills and frames; chips (now a filter) are the way in. Enough?
3. Fold long chains that end in a fork too?
4. Dropped structure lines to frames: acceptable, or draw them as a short stub from the frame's nearest edge?
5. Persist the filter and the camera per user or per device? Manual dragging: decide after seeing the packed result.
