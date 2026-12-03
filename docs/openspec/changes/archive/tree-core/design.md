# tree-core design

## Model
One table `tree_item` for groups and nodes, one `tree_edge` for dependencies.

`tree_item`: `id uuid` (client generated, idempotent create), `user_id`, `created_at`, `kind` (`group` | `node`), `parent_id` (self reference; null only for the user's root; a node must have one), `title`, `version`. No type-specific columns. Subtype tables share the item's id as primary key and cascade on delete; subtype rows carry the item's `user_id` and composite foreign keys `(item_id, kind, user_id) -> tree_item(id, kind, user_id)` (unique on those three) keep a subtype row on an item of the right kind and the same user:
- `tree_node(item_id, user_id, kind = 'node', status, deadline, details, started_on, closed_on)`: one row per node. `started_on` is null exactly when `not_started`; `closed_on` is set exactly when `done` or `archived` (the status says which close it was; the API still exposes `completedOn` / `archivedOn`, derived from it). Closing is only possible from `active`, so a closed node has both dates.
- `tree_branch(item_id, user_id, kind = 'group', color)`: one row per branch (a direct child of the root; that rule is enforced in code). Deeper groups and the root have no row; they inherit the colour read-only.
- A group without a `tree_branch` row has no data beyond `tree_item`. The root is a group created with the user (`UserCreatedEvent`); its children are the branches (sport, ...). A node's parent is a group.

`tree_edge(user_id, predecessor_id, successor_id)`, primary key on the pair. The successor is always a node. The predecessor is a node or a group: an edge from the node's own parent group is an **entry edge** ("the group is a status-less, always-satisfied predecessor"). Creating a node creates its entry edge unless the request names node predecessors instead.

## No ordering, branch colour
Items have no stored order. Siblings are listed by creation time (then id): branches as columns, groups inside a branch, and the nodes of a chain follow the edges (topological layers), not a position. `color` is set only on branches (direct children of the root); it is one id from a fixed palette of tokens defined in the UI (works in light and dark). Everything below a branch inherits it read-only: groups and nodes have no colour of their own, the client derives the effective colour from the ancestor branch. Setting a colour on a non-branch is 400 `validation`.

## Sample dataset for a new user
A synchronous `UserCreatedEvent` listener in `tree` creates the root and then a sample tree with English titles (the event's locale is ignored, no i18n for sample data), in the same transaction. The titles are ordinary data from then on: they are never translated and the user can edit or delete them under the usual rules. The sample uses the product's own examples (Sport: Aikido 1-4 dan, Running 5/10/21/42 km; Soft skills: Languages with English B1-C1 and Spanish A1, Diction; Certifications; Projects) with a mix of statuses and dates relative to the sign-up day, built through the same domain methods as user actions so it satisfies every invariant. Colours: one palette token per branch.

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
`tree.item` (entities, groups and nodes), `tree.edge` (edges, the invariant, deletion rules and `TreeService`: edge, status and delete operations), `tree.common`, `tree.web`. The module root holds only `package-info` and the published API. Business rules are plain methods on domain classes, tested without Spring; the HTTP and DB tests use Testcontainers.

## Open questions
- Moving an item to another parent: deferred; moving changes entry edges and must be specified separately. There is no reordering at all (decided).
- Palette: a preset of about 8 tokens rather than free hex; confirm in the UI design.
- Does a node with both an entry edge and a node predecessor stay gated by the node predecessor? Yes (all node predecessors must be `done`); the entry edge only satisfies the path-to-root rule.

## API decisions (task 1, recorded in `openapi.yaml`)
- `GET /tree` returns `{items, edges}`; items ordered by creation time then id; every item carries `color` (own, branches only), `effectiveColor` (inherited from the branch, read-only) and `version`; node-only fields are null on groups. The root is the item with `parentId` null. Entry edges are in `edges` (predecessor is a group).
- Create is idempotent by id: an owned id gives 200 with the stored item (body not compared); an id of another user is 409 `id_conflict`. Edge creation of an existing edge is 200.
- `version` (int64, incremented on every change) is optional in PATCH; a mismatch is 409 `version_conflict`.
- The generated server has `openApiNullable=false`, so null and absent are the same: `PATCH /nodes/{id}` replaces title, deadline and details as a whole (absent clears), the status dates are optional corrections (absent = unchanged). `PATCH /groups/{id}` is partial (nothing there needs clearing).
- Problem carries `itemIds` (`has_successors`: the successors; `predecessors_not_done`: the unfinished predecessors; `recursive_required`: the items concerned) and `edges` (`subtree_has_outside_edges`).
- New codes beyond the list above: `recursive_required` (delete of a node with successors or a non-empty group without `recursive`), `root_not_deletable`, `version_conflict`, `id_conflict`. A transition request has one optional `date` (the matching status date). A date not applicable to the node's status in PATCH is `invalid_date`.
- Branch colour is the `BranchColor` enum in the contract (request side): red, orange, amber, green, teal, blue, purple, pink; the contract is the palette, an unknown id is 400 `validation`. Responses carry it as a string. A branch needs a colour on create.
- Removing an edge between two closed nodes is 409 `edge_violates_invariant` (history, per CLAUDE.md).
- `POST /items:delete` is the path as written in the design; the generator maps it to `/api/v1/items:delete`.
- No `uniqueItems` on id lists: the generator would emit a Jackson 2 annotation that Boot 4 (Jackson 3) lacks; the server treats duplicates as one id.
- Entry edges: `POST /edges` with the node's own parent group as predecessor is allowed (re-adds the entry edge); an entry edge may be removed whenever the node keeps another incoming edge.
- `PATCH /nodes` on a closed node: title, details and the status dates are editable; a changed deadline is 400 `validation` (editable only while `not_started` or `active`).
- Transitions return the updated TreeItem (200); `POST /items:delete` returns 204.
- Storage: enum columns (`kind`, `status`) hold the Java enum names (`NODE`, `NOT_STARTED`); the API maps them to the lowercase tokens.
