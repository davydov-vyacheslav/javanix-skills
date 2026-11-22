# identity specification

Delivered by change `identity-github-oauth` (archived, phase 1).

## Requirements

### Requirement: Current user abstraction
Domain modules SHALL obtain the acting user only through the published `CurrentUserProvider` (user id), resolved from the security context on every call, and SHALL NOT read user or credential storage. A user that no longer exists or is disabled SHALL be treated as not authenticated; with no user the provider SHALL signal not-authenticated, mapped to a 401 problem response.

### Requirement: Current user endpoint
`GET /api/v1/me` SHALL return the user id, display name (GitHub name, falling back to the login) and avatar URL (nullable). It SHALL carry no settings.

#### Scenario: Anonymous
- WHEN `GET /me` is called without a session
- THEN the response is 401 problem `unauthorized`

### Requirement: Per-user data isolation
Every user-owned table SHALL carry `user_id` and every query SHALL be scoped by it. Accessing another user's record SHALL return 404, never 403. Every module SHALL have an integration test with two users that calls each endpoint as B against A's ids and expects 404 without data leakage.

#### Scenario: Cross-user read
- WHEN user B requests a record id owned by user A
- THEN the response is 404

#### Scenario: Cross-user write
- WHEN user B updates or deletes a record id owned by user A
- THEN the response is 404 and A's record is unchanged

### Requirement: Users and credentials
A user SHALL be modelled separately from its credentials; a credential SHALL be unique by (type, external id) and currently only of type `github`. Credential `data` SHALL hold only identity metadata (login, avatar). A user with `disabled_at` set SHALL NOT be able to log in and existing sessions SHALL stop authenticating (401).

#### Scenario: No auto-linking
- WHEN a new credential has a profile matching an existing user
- THEN it is not linked automatically

### Requirement: GitHub OAuth login
The system SHALL authenticate with the GitHub authorization code flow (scope `read:user`), identifying the user by the immutable numeric GitHub id. The GitHub access token SHALL NOT be stored. The first successful login SHALL create the user and a `github` credential and publish `UserCreatedEvent`; sign-up is open. After success the browser is redirected to `/`.

#### Scenario: First login
- WHEN an unknown GitHub id completes the flow
- THEN a user and a credential are created, `UserCreatedEvent` is published and a session starts

#### Scenario: Disabled account
- WHEN a known GitHub id whose user is disabled completes the flow
- THEN no session starts and the browser is redirected to `/login?error`

#### Scenario: Any other failure
- WHEN the user cancels at GitHub, the `state` is missing, wrong or replayed, or GitHub fails
- THEN no session is created and the browser is redirected to `/login?error` with no distinct reasons

#### Scenario: Forged callback while signed in
- WHEN a failing callback arrives with a signed-in session cookie
- THEN that session stays valid

#### Scenario: Renamed GitHub account
- WHEN a known GitHub id logs in with a new login name
- THEN the same user is used and the credential metadata is updated

### Requirement: Sessions and CSRF
The system SHALL use server-side sessions with an opaque id in an HttpOnly, SameSite=Lax cookie (Secure except on localhost) and a 30-day rolling idle timeout. Mutating requests SHALL require a CSRF token in `X-XSRF-TOKEN`; GET requests SHALL NOT. CORS SHALL NOT be enabled.

#### Scenario: Missing CSRF token
- WHEN an authenticated POST has no valid CSRF token
- THEN the response is 403 problem `csrf` and nothing changes

### Requirement: Logout
`POST /api/v1/auth/logout` SHALL invalidate the session and return 204, also when there is no valid session.

#### Scenario: Logout
- WHEN the user logs out
- THEN the session id no longer authenticates

### Requirement: Test authentication
Tests SHALL authenticate through a helper under `src/test` that creates a user, a credential, settings and a real session. No production class, profile, property or endpoint SHALL allow logging in without GitHub.

#### Scenario: No bypass
- WHEN the production jar runs with any profile
- THEN the only way to obtain a session is the GitHub callback

### Requirement: Account data export and deletion
A signed-in user SHALL be able to export all own data (`GET /api/v1/me/export`, JSON assembled from modules' export contributors, never including session data) and delete the account (`DELETE /api/v1/me`, 204, every user-owned row cascaded, session ended, permanent).

#### Scenario: Export
- WHEN the user requests the export
- THEN the response is 200 with a JSON file of only that user's data

#### Scenario: Delete account
- WHEN the user deletes the account
- THEN every row of the user is gone and later requests with the old session are 401
