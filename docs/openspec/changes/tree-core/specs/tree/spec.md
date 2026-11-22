## ADDED Requirements

### Requirement: Per-user tree with one root
The system SHALL keep for each user exactly one root group, created together with the user. Groups nest to arbitrary depth below it; a node's parent is a group. Items of one user SHALL be invisible to other users (404).

#### Scenario: New user
- WHEN a user is created
- THEN a root group exists for them and `GET /api/v1/tree` returns it with no edges

#### Scenario: Cross-user access
- WHEN user B requests an item id that belongs to user A
- THEN the response is 404

### Requirement: Branch colour
A branch (a direct child of the root) SHALL have a colour chosen from the fixed palette; groups and nodes below it SHALL show it read-only and SHALL NOT have their own colour. Items SHALL have no user-defined order: siblings are listed by creation time and the nodes of a chain by their edges.

#### Scenario: Colour on a branch
- WHEN a user sets a palette colour on a branch
- THEN the branch and everything below it are shown in that colour

#### Scenario: Colour on a non-branch
- WHEN a user sets a colour on a group below a branch or on a node
- THEN the response is 400 `validation`

### Requirement: Sample dataset for new users
When a user is created the system SHALL create a sample tree whose titles are in the user's sign-up locale (`en` when unknown). The sample SHALL satisfy every rule of this capability, and its titles SHALL be ordinary user data afterwards.

#### Scenario: Russian sign-up
- WHEN a user signs up with a Russian locale
- THEN the sample branches, groups and nodes have Russian titles

#### Scenario: Default language
- WHEN the locale is unknown
- THEN the sample is in English

#### Scenario: Sample is editable
- WHEN the user deletes or renames a sample item
- THEN the usual rules apply and no sample logic remains

### Requirement: Node status chain
A node SHALL have one of `not_started`, `active`, `done`, `archived`. Allowed transitions are `not_started -> active`, `active -> done` and `active -> archived`; reopening is forbidden. Groups have no status.

#### Scenario: Start requires finished predecessors
- WHEN a user starts a node that has a predecessor node not `done`
- THEN the response is 409 `predecessors_not_done` and the status is unchanged

#### Scenario: No archive from not_started
- WHEN a user archives a `not_started` node
- THEN the response is 409 `invalid_transition`

#### Scenario: No reopening
- WHEN a user moves a `done` or `archived` node to any other status
- THEN the response is 409 `invalid_transition`

#### Scenario: Archive with successors
- WHEN a user archives an `active` node that has successors
- THEN the response is 409 `has_successors` listing the successors and nothing changes

### Requirement: Status dates
The system SHALL store the date a node became `active` (`started_on`), `done` (`completed_on`) or `archived` (`archived_on`). Each is optional in the transition request and defaults to today in the user's timezone. A supplied date SHALL NOT be in the future, and a closing date SHALL NOT precede `started_on`. The dates of a closed node MAY be corrected later under the same checks.

#### Scenario: Defaults
- WHEN a node is started, completed or archived without a date
- THEN the matching date is today in the user's timezone

#### Scenario: Future date
- WHEN a node is completed with a date later than today in the user's timezone
- THEN the response is 409 `invalid_date` and the node is unchanged

#### Scenario: Correcting a date
- WHEN a user changes the `completed_on` of a `done` node to an earlier valid date
- THEN the date is updated and the status and edges are unchanged

#### Scenario: Closing before starting
- WHEN a node is completed with a date earlier than its `started_on`
- THEN the response is 409 `invalid_date` and the node is unchanged

### Requirement: Dependency edges
Dependencies SHALL be directed edges forming a DAG. For every edge `u -> v`: if `v` is `active`, `done` or `archived`, `u` is a group (entry edge) or `done`; `u` is never `archived`.

#### Scenario: Cycle
- WHEN an edge would close a cycle
- THEN the response is 409 `would_create_cycle`

#### Scenario: Unfinished predecessor for an active node
- WHEN an edge is added from a non-`done` node to an `active` node
- THEN the response is 409 `edge_violates_invariant`

#### Scenario: Edge from an archived node
- WHEN an edge is added whose predecessor is `archived`
- THEN the response is 409 `edge_violates_invariant`

### Requirement: No orphan nodes
Every node SHALL keep at least one incoming edge (entry edge from its group or an edge from a node).

#### Scenario: Remove the last incoming edge
- WHEN a user removes the only incoming edge of a node
- THEN the response is 409 `last_incoming_edge`

#### Scenario: Rewire
- WHEN a user adds a new incoming edge and then removes the old one
- THEN both succeed

### Requirement: Deletion
The system SHALL delete a node without successors together with its edges, support deleting several items atomically, and delete a node with successors only with `recursive=true` when its subtree has no edges from outside the subtree. Deleting a non-empty group requires `recursive=true` and no edge between its descendants and nodes outside it. The root SHALL NOT be deletable.

#### Scenario: Leaf node
- WHEN a node without successors is deleted
- THEN the node and its edges are gone

#### Scenario: Node with successors, not recursive
- WHEN a node with successors is deleted without `recursive`
- THEN the response is 409 and nothing is deleted

#### Scenario: Subtree with an outside edge
- WHEN a recursive delete would remove a node that has a predecessor outside the subtree
- THEN the response is 409 `subtree_has_outside_edges` listing the edges and nothing is deleted

#### Scenario: Batch is atomic
- WHEN one id in a batch cannot be deleted
- THEN none of them is deleted
