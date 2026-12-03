# tree: delta for change tree-map

## ADDED Requirements

### Requirement: Item names
The name (`title`) of every item (branch, group, node) SHALL be 1 to 20 characters after trimming, and the system SHALL reject any other length with 400 `validation`, on create and on update. Long text SHALL live in `details`, which only nodes have (up to 10000 characters). Groups and branches SHALL NOT have `details` and SHALL NOT have a description. The root is not named by the user.

#### Scenario: Name at the limit
- WHEN a node is created with a 20-character title
- THEN it is created

#### Scenario: Name over the limit
- WHEN a node, group or branch is created or renamed with a 21-character title
- THEN the response is 400 `validation` and nothing changes

#### Scenario: Empty name
- WHEN a title is empty or only blanks
- THEN the response is 400 `validation`

#### Scenario: Groups have no details
- WHEN a group or branch is created or updated
- THEN the request has no `details` property and the stored group has none

## MODIFIED Requirements

### Requirement: Sample dataset for new users
When a user is created the system SHALL create a sample tree with English titles, whatever the sign-up locale. Every sample title SHALL be at most 20 characters, and the sample SHALL satisfy every rule of this capability. Its titles SHALL be ordinary user data afterwards.

#### Scenario: Any sign-up language
- WHEN a user signs up with a Russian, Ukrainian or unknown locale
- THEN the sample branches, groups and nodes have English titles

#### Scenario: Sample titles fit
- WHEN the sample tree is created
- THEN no title is longer than 20 characters

#### Scenario: Sample is editable
- WHEN the user deletes or renames a sample item
- THEN the usual rules apply and no sample logic remains

### Requirement: Create and edit
Groups and nodes SHALL be created with a client-generated UUID and creation SHALL be idempotent by id: repeating a create for an owned id of the same kind returns 200 with the stored item (the body is not compared, and a node repeat is answered before its `predecessorIds` are resolved); an id that belongs to another user or to an item of the other kind is 409 `id_conflict`. A title SHALL follow `Item names`. A new node gets an entry edge from its parent group, or edges from the given node `predecessorIds` (at most 50) instead; each edge is checked against the edge invariant. `PATCH /nodes/{id}` replaces title, deadline and details as a whole (absent clears) and may correct the status dates; a closed node's deadline cannot be changed (400 `validation`). `PATCH /groups/{id}` is partial and carries no details. An optional `version` in PATCH that does not match is 409 `version_conflict`.

#### Scenario: Repeat of a create
- WHEN a create is repeated with an id the user already owns, even after a predecessor named in the first request was deleted
- THEN the response is 200 with the stored item and no second edge exists

#### Scenario: Id of the other kind
- WHEN a node is created with the id of a group, or a group with the id of a node
- THEN the response is 409 `id_conflict`

#### Scenario: Stale version
- WHEN a PATCH carries a version older than the stored one
- THEN the response is 409 `version_conflict` and nothing changes

#### Scenario: Long text goes to details
- WHEN a node is saved with a 20-character title and a 500-character details text
- THEN both are stored unchanged
