# identity-github-oauth design

## Model
`users(id uuid, created_at, updated_at, disabled_at)` holds nothing personal. `credentials(id, user_id, type, external_id, data jsonb, created_at)` with a CHECK `type IN ('github')`, unique on (type, external_id); `data` holds only login and avatar URL. Display name, login and avatar come from the credential, so a user can later own several credentials without schema change. Timezone and locale live in `user_settings` (`settings-module`).

## Login
Spring Security `oauth2Login` with the built-in `github` provider, scope `read:user`, redirect `{baseUrl}/api/v1/auth/github/callback`, login started at `/oauth2/authorization/github`. The user is identified by the immutable numeric GitHub id, never the login. The access token is not stored. First login creates user and credential in one transaction and publishes `UserCreatedEvent` (the locale is read from `Accept-Language` of the callback request and carried by the event). Any failure redirects to `/login?error` without reasons; a disabled user gets the same redirect. A failing callback must not invalidate an existing signed-in session.

## Sessions and CSRF
Spring Session JDBC, opaque id in an HttpOnly, SameSite=Lax cookie (Secure except on localhost), 30-day rolling idle timeout. CSRF: double-submit cookie with header `X-XSRF-TOKEN` on mutating requests only. Same origin, so no CORS. The session tables are part of `V001`; a test compares them with Spring Session's own DDL so they cannot drift.

## CurrentUserProvider
The only way domain modules learn the acting user: resolved from the security context on every call (id only). A deleted or disabled user is not authenticated; no user -> not-authenticated exception -> 401 problem. Modules never read `users` or `credentials`.

## Isolation rules (apply to every module)
Every user-owned table has `user_id`; repositories expose only user-scoped finders; another user's id is 404, never 403. Every module has a two-user integration test hitting each endpoint with B against A's ids.

## Account export and deletion
`GET /me/export` downloads JSON assembled from `AccountExportContributor` beans that each module publishes (identity: profile; settings: settings; tree: items and edges later). `DELETE /me` removes the user and cascades every user-owned row, ends the session, returns 204.

## Test authentication
A helper under `src/test` creates a user, a `github` credential, a settings row (through the event) and a real session, and returns the session cookie plus CSRF token. `Api` wraps MockMvc (`as(user).get/post/...`, CSRF added for non-GET). The GitHub endpoints are stubbed with a local HTTP stub for the login tests. No production profile, property or endpoint can log in without GitHub.

## Problems
RFC 9457 `application/problem+json` for every error with a stable `code`: `unauthorized` (401), `csrf` (403), `not_found` (404), `validation` (400). The advice lives in `common`.

## Module layout
`identity` root: `CurrentUser`, `CurrentUserProvider`, `UserCreatedEvent`, `AccountExportContributor`, `NotAuthenticatedException`. Sub-packages `internal.persistence`, `internal.github`, `internal.web`, `security` (not part of the published API).

## Open questions
- Keep `disabled_at` now (no UI or admin to set it) or add it with the first need? Proposal: keep, it costs one column and the login/session rules already depend on it.
- Linking a second credential: schema allows it, no endpoint now.
