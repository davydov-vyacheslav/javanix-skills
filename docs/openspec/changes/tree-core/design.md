# tree-core design

## Model
One table `tree_item` for groups and nodes, one `tree_edge` for dependencies.

`tree_item`: `id uuid` (client generated, idempotent create), `user_id`, `created_at`, `kind` (`group` | `node`), `parent_id` (self reference; null only for the user's root), `title`, `color` (branches only), and node-only columns `status` (`not_started` | `active` | `done` | `archived`), `deadline date`, `completed_on date`, `started_on date`, `completed_on date`, `archived_on date`, `details text`, `version`. Checks: a group has no status, dates or details; a node has a status; `started_on` is set from `active` on, `completed_on` only when `done`, `archived_on` only when `archived`, and a closed node has a `started_on` (closing is only possible from `active`). The root is a group created with the user (`UserCreatedEvent`); its children are the branches (sport, ...). A node's parent is a group.

`tree_edge(user_id, predecessor_id, successor_id)`, primary key on the pair. The successor is always a node. The predecessor is a node or a group: an edge from the node's own parent group is an **entry edge** ("the group is a status-less, always-satisfied predecessor"). Creating a node creates its entry edge unless the request names node predecessors instead.

## No ordering, branch colour
Items have no stored order. Siblings are listed by creation time (then id): branches as columns, groups inside a branch, and the nodes of a chain follow the edges (topological layers), not a position. `color` is set only on branches (direct children of the root); it is one id from a fixed palette of tokens defined in the UI (works in light and dark). Everything below a branch inherits it read-only: groups and nodes have no colour of their own, the client derives the effective colour from the ancestor branch. Setting a colour on a non-branch is 400 `validation`.

## Sample dataset for a new user
A synchronous `UserCreatedEvent` listener in `tree` creates the root and then a sample tree in the language of the event's locale (`en` default, `ru`, `uk`), in the same transaction. The titles are ordinary data from then on: they are never translated again and the user can edit or delete them under the usual rules. The sample uses the product's own examples (Sport: Aikido 1-4 dan, Running 5/10/21/42 km; Soft skills: Languages with English B1-C1 and Spanish A1, Diction; Certifications; Projects) with a mix of statuses and dates relative to the sign-up day, built through the same domain methods as user actions so it satisfies every invariant. Colours: one palette token per branch.

## Why the no-orphan rule is "keep at least one incoming edge"
Every node has at least one incoming edge (entry or from a node), the graph is acyclic, and every group is under the root through `parent_id`. Following incoming edges back from any node therefore always ends at a group, hence at the root. "An edge may be removed only if the successor keeps an alternative path to the root" is equivalent to "the successor keeps another incoming edge". One count query, no graph search.

## Invariants (checked in one place, `tree.edge`)
For every edge `u -> v`: `v` in {`active`, `done`, `archived`} => `u` is a group or `done`; `u` is not `archived`; no cycles among nodes. Checked on edge creation and on every status transition; a violation is a 409 problem with a stable `code`.

## Status transitions
`POST /api/v1/nodes/{id}/transitions` with `to`. Allowed: `not_started -> active` (all node predecessors `done`), `not_started -> active` stores `started_on`, `active -> done` stores `completed_on`, `active -> archived` stores `archived_on`. Each date is optional in the request; when omitted it is today in the user's timezone (settings, via the `Clock`). A supplied date must not be in the future (later than today in the user's zone) and a closing date must not precede `started_on`; violations are `invalid_date`. A closed node's dates can be corrected later with `PATCH /nodes/{id}` under the same two checks (closed nodes are history; the correction does not change status or edges). `active -> archived` (rejected with `has_successors` and the list of successors while any exist; the client shows the choice: delete them or rewire). Everything else is `invalid_transition`. No reopening.

## Deletion
`POST /api/v1/items:delete` `{ids, recursive}`, atomic over all ids.
- A node with no successors: deleted with its edges.
- A node with successors: only with `recursive=true`, and only if every node of its subtree (the node plus all transitive successors) has all its incoming edges from inside the subtree (the deleted node's own incoming edges are removed). Entry edges from a group outside the deleted set count as outside edges. Otherwise 409 `subtree_has_outside_edges` listing the blocking edges.
- A group: always recursive over its descendants (groups and nodes); allowed only if no edge connects a descendant node to a node outside the deleted set. Deleting a non-empty group requires `recursive=true`.
- The root cannot be deleted. `done` and `archived` nodes follow the same rules.

## API (OpenAPI first, ids are client UUIDs)
`GET /tree` (all items and edges of the user; personal scale, one response), `POST /groups`, `PATCH /groups/{id}` (title; colour on a branch), `POST /nodes`, `PATCH /nodes/{id}` (title, deadline, details, status dates of closed nodes, version for conflict detection), `POST /nodes/{id}/transitions`, `POST /edges`, `DELETE /edges/{predecessorId}/{successorId}`, `POST /items:delete`. Problem codes: `invalid_transition`, `predecessors_not_done`, `has_successors`, `edge_violates_invariant`, `would_create_cycle`, `last_incoming_edge`, `subtree_has_outside_edges`, `invalid_date`. Cross-user access is 404.

## Module layout
`tree.item` (entities, groups and nodes), `tree.edge` (edges and the invariant), `tree.status` (transitions), `tree.delete`, `tree.common`, `tree.web`. The module root holds only `package-info` and the published API. Business rules are plain methods on domain classes, tested without Spring; the HTTP and DB tests use Testcontainers.

## Open questions
- Moving an item to another parent: deferred; moving changes entry edges and must be specified separately. There is no reordering at all (decided).
- Palette: a preset of about 8 tokens rather than free hex; confirm in the UI design.
- Does a node with both an entry edge and a node predecessor stay gated by the node predecessor? Yes (all node predecessors must be `done`); the entry edge only satisfies the path-to-root rule.
