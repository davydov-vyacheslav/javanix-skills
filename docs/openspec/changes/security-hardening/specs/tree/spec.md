# tree specification (delta: security-hardening)

## ADDED Requirements

### Requirement: Per-user limits
The service is public and sign-up is open, so what one user may store SHALL be bounded: items (groups and nodes, the root included) by `skills.limits.max-items` (default 1000) and edges by `skills.limits.max-edges` (default 3000). A create beyond a limit SHALL be rejected with 422 and the problem code `limit_reached`, and nothing changes. Repeating a create that already succeeded SHALL NOT count and SHALL stay idempotent. The limit is per user. The sample dataset of a new user SHALL stay far below the limits.

#### Scenario: Too many items
- WHEN a user who has `max-items` items creates one more group or node
- THEN the response is 422 `limit_reached` and the tree is unchanged

#### Scenario: Repeat
- WHEN the same create request that succeeded is sent again at the limit
- THEN the response is 200 with the existing item

#### Scenario: Too many edges
- WHEN a user at `max-edges` creates one more edge, or a node whose entry or predecessor edges would exceed it
- THEN the response is 422 `limit_reached` and nothing is created (a node created in the same request is rolled back)

#### Scenario: Per user
- WHEN one user is at a limit
- THEN another user can still create items and edges

### Requirement: Parallel creates stay idempotent
Creates with the same client id sent at the same moment by one user SHALL give exactly one 201 and otherwise 200, never a server error, because every tree mutation first takes the user's root-row lock.

#### Scenario: Six at once
- WHEN six creates of the same group id are sent at once
- THEN one answers 201, the others 200, and one group exists
