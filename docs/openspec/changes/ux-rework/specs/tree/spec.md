# tree specification (delta: ux-rework, package 3 backend)

No contract change: the existing node creation is the atomic "successor" operation. This delta only adds scenarios to the existing requirement `Create and edit`.

## MODIFIED Requirements

### Requirement: Create and edit
Unchanged text. A client that creates a successor sends `parentId` (the predecessor's parent) and `predecessorIds` with the predecessor; the node and its edge are created in one transaction or not at all.

#### Scenario: Successor in one request
- WHEN a node is created with `predecessorIds` of one existing node that is not archived
- THEN the response is 201, the node is `not_started` under the given parent, and exactly one edge predecessor -> node exists (no entry edge from the parent group)

#### Scenario: Rejected successor leaves nothing
- WHEN the request is rejected after the node would have been stored (archived predecessor 409 `edge_violates_invariant`, foreign predecessor 404, edge or item limit 422 `limit_reached`)
- THEN neither the node nor any of its edges exists afterwards

#### Scenario: Invalid title with a predecessor
- WHEN the title is longer than 20 characters
- THEN the response is 400 `validation` and nothing is created

# tree specification (delta: ux-rework, package 4 rules)

Contract change, compatible: no new endpoint, no new enum value, two new 409 codes (`reopen_blocked_by_successors`, `terminal_node_frozen`). Terminal = `done` or `archived`. Owner decisions: "a terminal task: its dates do not change" (owner correction: predecessors and edges keep their old rules) and "if a terminal task has no started successors, the task can be reopened".

Choices made here: the reopen reuses `POST /nodes/{id}/transitions` with `to: active` (the current status tells it from a start); it takes no `date` (400 `validation` when sent); the transition request has no `version`, so the stale-client guard is the status itself (a repeated reopen is 409 `invalid_transition`) and every transition bumps the item version. "Started" successor = any status other than `not_started`. Frozen means the dates (deadline, `startedOn`, `completedOn`, `archivedOn`); the stored values may be resent in a PATCH unchanged. Title and details stay editable. The deadline of a closed node was 400 `validation` before and is now 409 `terminal_node_frozen`.

## MODIFIED Requirements

### Requirement: Status transitions
Allowed: `not_started -> active` (all predecessor nodes `done`), `active -> done`, `active -> archived` (no successors) and the reopen `done -> active`, `archived -> active`. A reopen SHALL be allowed only while every successor is `not_started`; otherwise 409 `reopen_blocked_by_successors` with the started successors in `itemIds`. A reopen keeps `startedOn`, clears the closing date (`completedOn` or `archivedOn` become null), checks no predecessors (they are `done` by the invariant) and runs under the tree lock. Every other transition out of `done` or `archived` is 409 `invalid_transition`.

#### Scenario: Reopen a done node
- WHEN a `done` node whose successors are all `not_started` (or none) gets `to: active`
- THEN the response is 200, status `active`, `startedOn` unchanged, `completedOn` null, version incremented

#### Scenario: Reopen an archived node
- WHEN an `archived` node gets `to: active`
- THEN the response is 200, status `active`, `startedOn` unchanged, `archivedOn` null

#### Scenario: Reopen blocked
- WHEN a `done` node has a successor that is `active`, `done` or `archived`
- THEN the response is 409 `reopen_blocked_by_successors`, `itemIds` lists those successors and nothing changes

#### Scenario: Reopen with a date
- WHEN a reopen request carries `date`
- THEN the response is 400 `validation`

#### Scenario: Reopen of a node that is not terminal
- WHEN an `active` node gets `to: active`
- THEN the response is 409 `invalid_transition`

#### Scenario: Foreign node
- WHEN another user's node is reopened
- THEN the response is 404

### Requirement: Closed nodes are history
`done -> done` edges MAY be added and the invariant applies to edges of terminal nodes as to any other. Removal of edges is governed by the requirement "Edge removal" below, not by the status of the ends. New: a terminal node SHALL be frozen as to its dates: its deadline, `startedOn` and closing date do not change; changing them is 409 `terminal_node_frozen`. Title and details stay editable. The way to correct dates is: reopen, edit, close again.

#### Scenario: Dates of a terminal node
- WHEN a PATCH changes the deadline, `startedOn`, `completedOn` or `archivedOn` of a `done` or `archived` node
- THEN the response is 409 `terminal_node_frozen` and nothing changes

#### Scenario: Title and details of a terminal node
- WHEN a PATCH changes only title and details of a `done` node (dates resent unchanged or absent)
- THEN the response is 200

#### Scenario: Edges of a terminal node
- WHEN an edge into a `done` node is added from a `done` node
- THEN the response is 201 (history correction, as before)

#### Scenario: Correct a date through a reopen
- WHEN a `done` node is reopened, its `startedOn` corrected by PATCH and it is closed again
- THEN each step succeeds

### Requirement: Edge removal
This MODIFIES "No orphan nodes" and the history clause of "Closed nodes are history" of the main spec. The system SHALL remove an edge between two tasks whatever the statuses of its ends (no 409 `edge_violates_invariant` on removal). Every node keeps at least one incoming edge, stored: when the removed edge is the successor's last incoming edge, the server SHALL add the entry edge from the successor's parent group in the same transaction, so the successor becomes an entry node again and keeps its status. Removing the entry edge itself (the parent group as predecessor) while it is the last incoming edge SHALL be 409 `last_incoming_edge` (the edge would be restored at once). Removal cannot violate the edge invariant: an entry edge is always satisfied and no rule needs a predecessor to exist. An unknown edge is 404, also on a repeat. Concurrent removals are serialized by the tree lock.

#### Scenario: Remove a done to done edge
- WHEN a user removes an edge between two `done` nodes
- THEN the response is 204 and the successor's predecessor is its parent group

#### Scenario: Remove an edge with an archived end
- WHEN a user removes an edge from a `done` node to an `archived` node
- THEN the response is 204

#### Scenario: Back to an entry node
- WHEN a node's only incoming edge comes from another node and it is removed
- THEN the response is 204, the node has the entry edge from its parent group, and an `active` node stays `active`

#### Scenario: Rewire
- WHEN a user adds a new incoming edge and then removes the old one
- THEN both succeed and the node keeps only the new edge

#### Scenario: The entry edge is the last one
- WHEN a user removes the entry edge and it is the node's only incoming edge
- THEN the response is 409 `last_incoming_edge`

#### Scenario: Foreign or unknown edge
- WHEN another user's edge, or an edge that does not exist, is removed
- THEN the response is 404

#### Scenario: Two removals
- WHEN the two incoming edges of a node (entry edge and a task edge) are removed concurrently
- THEN at least one succeeds, the other is 204 or 409 `last_incoming_edge`, and the node keeps one incoming edge

### Requirement: Problem codes
Adds `terminal_node_frozen` (a date of a terminal node) and `reopen_blocked_by_successors` (`itemIds`: the started successors) to the 409 codes. The 400 `validation` for the deadline of a closed node is gone.
