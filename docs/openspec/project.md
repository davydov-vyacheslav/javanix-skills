# Skill Tree project context

Personal-development skill tree: Java 25 / Spring Boot 4 modular monolith + React PWA. Domain rules: `CLAUDE.md`. Decisions: `docs/ROADMAP.md`.

## Conventions for specs
- `docs/openspec/specs/<capability>/spec.md` = current behaviour (source of truth once a change is archived).
- `docs/openspec/changes/<id>/` = proposal.md, design.md (optional), tasks.md, specs/<capability>/spec.md with `## ADDED|MODIFIED|REMOVED Requirements` deltas. Finished changes move to `changes/archive/`.
- Requirements use SHALL; each has at least one `#### Scenario:` with WHEN/THEN.
- All user data is scoped by `user_id` on every query.
- Published module events are named with an `Event` suffix.

## Schema
`V001__initial_schema.sql` is edited in place until the first deploy; Flyway migrations are append-only from then on.

## Capabilities (planned)
identity, settings, app-shell (current); tree (next)
