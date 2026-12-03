# tasks (one per implementer run)

1. OpenAPI: `GET /me`, `DELETE /me`, `GET /me/export`, `POST /auth/logout`, the Problem schema and codes; lint passes.
2. `V001`: `users`, `credentials`, Spring Session tables; test that they match Spring Session's DDL; Spring Session and Security dependencies; config via `SKILLS_GITHUB_*`, startup failure when empty; Compose passes the variables.
3. Problem+json advice in `common`; 401/403/404/400 shapes and tests.
4. Security config: sessions, cookie, CSRF, same-origin, `ProblemSecurityHandlers`.
5. GitHub login: user service, credential create/rename, disabled user, failure redirect to `/login?error`, `UserCreatedEvent` with locale; GitHub stub and login tests.
6. `CurrentUserProvider`, `/me`, logout (idempotent), disabled/deleted user is 401.
7. Test kit: `Api`, `TestUsers` (two users with real sessions), `IntegrationTest` wiring; the isolation-test pattern documented in the testkit javadoc.
8. Export (contributors) and delete account with cascade; tests.
9. Fold the delta into `docs/openspec/specs/identity/spec.md`, archive, update `CLAUDE.md` (commands for the GitHub OAuth App setup).
