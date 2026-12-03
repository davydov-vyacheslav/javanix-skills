# identity-github-oauth

## Why
Skill Tree is multi-user: every item belongs to a user and every query is scoped by it. Nothing else can be built or tested without a way to know who the acting user is.

## What changes
- Capability `identity` (new): GitHub OAuth login, server-side sessions with CSRF, `GET /me`, logout, account export and deletion, the `CurrentUserProvider` other modules use, per-user isolation rules.
- Schema in `V001`: `users`, `credentials`, Spring Session tables.
- Test-only authenticated-user helper in the testkit (two-user fixture for isolation tests). No mock login, dev login or bypass exists in production code, including local development: local runs use a real GitHub OAuth App.
- Environment: `SKILLS_GITHUB_CLIENT_ID`, `SKILLS_GITHUB_CLIENT_SECRET` (the app refuses to start without them); Compose passes them through.

## Not in this change
Settings (`settings-module`, same phase), screens (login page and settings: `app-shell-ui`, same phase), other login providers, account linking.

## Impact
New module `identity` (published API: `CurrentUser`, `CurrentUserProvider`, `UserCreatedEvent`, `AccountExportContributor`), `common` gets the problem+json advice, Spring Security and Spring Session JDBC dependencies, new endpoints under `/api/v1`.
