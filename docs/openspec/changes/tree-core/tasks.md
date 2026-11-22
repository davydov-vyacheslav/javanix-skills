# tasks (one per implementer run)

1. OpenAPI: paths and schemas above; lint passes; generated server interfaces compile.
2. `V001` tables `tree_item`, `tree_edge` with checks and indexes; entities and repositories; root created on `UserCreatedEvent`; isolation test for the tables.
3. Groups and nodes: create (idempotent by id), update (branch colour from the palette), read tree in creation order; entry edge on node creation; `GET /tree`.
4. Edge invariant and edge creation/removal: cycle check, invariant, `last_incoming_edge`; unit tests of the rules plus HTTP tests.
5. Status transitions: the chain, `predecessors_not_done`, `has_successors` with the list, `startedOn`/`completedOn`/`archivedOn` stored, defaulted via `Clock` in the user's timezone, ordering check.
6. Deletion: leaf, batch, recursive node subtree check, group deletion, root protection; atomicity test.
7. Sample dataset: `UserCreatedEvent` listener, en/ru/uk titles, dates relative to the sign-up day, built through the domain methods; test that it satisfies the invariants in every language.
8. Cross-user isolation tests for every endpoint (404), problem-code contract tests.
9. Fold the delta into `docs/openspec/specs/tree/spec.md`, archive the change, update `CLAUDE.md` state.
