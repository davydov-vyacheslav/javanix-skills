# tree-core

## Why
The product is a tree of personal-development goals with dependencies and statuses. Everything else (UI, offline, deploy) needs a server-enforced core: the structure, the status chain and the dependency rules. The rules are decided in `CLAUDE.md` ("Decisions on the model"); this change turns them into a contract, a schema and tests.

## What changes
- Capability `tree` (new): per-user tree with one root, groups of arbitrary nesting, nodes with status, directed dependency edges (a DAG).
- OpenAPI: read the whole tree, create/update groups and nodes, status transitions, add/remove edges, batch delete.
- Schema: `tree_item` and `tree_edge` in `V001`.
- Server-side enforcement of: the status chain, the edge invariant, the no-orphan rule, cycle rejection, the deletion rules.

## Not in this change
Identity and settings (phase 1; this change relies on `CurrentUser`, the user timezone and the test-only user helper from it), the screens (`tree-ui`, the same roadmap phase), reordering and moving items between parents, offline sync, notifications for deadlines.

## Impact
New module `tree` (`allowedDependencies = {"common", "api", "identity", "settings"}`), new tables, new endpoints under `/api/v1`. Depends on phase 1 (`identity-github-oauth`, `settings-module`) being merged first.
