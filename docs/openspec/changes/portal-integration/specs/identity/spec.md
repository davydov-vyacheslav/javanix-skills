# identity specification (delta: portal-integration)

Replaces GitHub OAuth by OIDC through the portal IdP. Contract and decisions: `design.md` sections 2 to 4. Unchanged requirements (current user abstraction, per-user data isolation, sessions and CSRF, account data export and deletion) are not repeated.

## MODIFIED Requirements

### Requirement: Current user endpoint
`GET /api/v1/me` SHALL return the user id, display name (the IdP `name` claim, falling back to `preferred_username`) and avatar URL (the `picture` claim, nullable). It SHALL carry no settings.

#### Scenario: Anonymous
- WHEN `GET /me` is called without a session
- THEN the response is 401 problem `unauthorized`

#### Scenario: Name fallback
- WHEN the IdP profile has no `name`
- THEN `displayName` is the `preferred_username`

### Requirement: Users and credentials
A user SHALL be modelled separately from its credentials; a credential SHALL be unique by (type, external id) and currently only of type `oidc` (the schema CHECK allows nothing else), whose external id is the IdP `sub`. Credential `data` SHALL hold only identity metadata (login, name, avatar URL), never a token. A user with `disabled_at` set SHALL NOT be able to log in and existing sessions SHALL stop authenticating (401). The skills user id SHALL be the application's own id, never the IdP `sub`.

#### Scenario: No auto-linking
- WHEN a new credential has a profile matching an existing user
- THEN it is not linked automatically

#### Scenario: Credential type
- WHEN a credential of any type other than `oidc` is inserted
- THEN the database rejects it

### Requirement: Logout
`POST /api/v1/auth/logout` SHALL invalidate the application session, expire the `SESSION` cookie and return 200 with `{redirectUrl}`: the IdP end-session URL carrying the stored ID token as `id_token_hint` and `post_logout_redirect_uri` `{baseUrl}/` (no `state`), or `/` when there is no session or no stored ID token. It SHALL be idempotent: without a valid session it also returns 200 with `/`, and it needs the CSRF token only when a session exists. The client SHALL navigate the browser to `redirectUrl`. The ID token string SHALL be the only IdP token kept in the session; the access token SHALL NOT be stored.

#### Scenario: Logout
- WHEN the user logs out
- THEN the session id no longer authenticates, the response carries the end-session URL, and the browser navigates there and returns to `/` showing the login page

#### Scenario: No session
- WHEN logout is called without a valid session
- THEN the response is 200 with `redirectUrl` `/`

#### Scenario: IdP unreachable at logout
- WHEN the IdP does not answer the end-session navigation
- THEN the application session is already ended

### Requirement: Test authentication
Tests SHALL authenticate through a helper under `src/test` that creates a user, an `oidc` credential, settings and a real session; the login flow itself SHALL be tested against a stub issuer under `src/test` that signs ID tokens with a test key. No production class, profile, property or endpoint SHALL allow logging in without the IdP.

#### Scenario: No bypass
- WHEN the production jar runs with any profile
- THEN the only way to obtain a session is the IdP callback

## ADDED Requirements

### Requirement: OIDC login
The system SHALL authenticate users as a confidential OIDC client of the portal IdP (registration `idp`, client id `skills`, authorization code flow with PKCE, scopes `openid profile`, no refresh token), configured through `skills.auth.idp.issuer`, `internal-url` (optional, base of the server-to-server calls, default the issuer), `client-id` and `client-secret`; a blank issuer, client id or secret, or an issuer or internal URL with a trailing slash, SHALL fail startup. It SHALL NOT use issuer discovery, so startup and live sessions do not depend on IdP availability. The browser flow SHALL start at `/oauth2/authorization/idp` and return on `/api/v1/auth/oidc/callback`. The ID token SHALL be validated (signature through the IdP key set, `iss` equal to the configured issuer, `aud` containing the client id, expiry, `nonce`; `state` in the pre-auth session). The user SHALL be identified by `sub`, never by login or name; `preferred_username` is required and a token without `sub` or `preferred_username` is a failed login. The first successful login SHALL create the user and an `oidc` credential and publish `UserCreatedEvent`; sign-up is open and the sign-up locale comes from the callback's Accept-Language as before. After success the browser SHALL be redirected to `/`. The application keeps its own session; the IdP token is used once.

#### Scenario: First login
- WHEN an unknown `sub` completes the flow
- THEN a user and an `oidc` credential are created, `UserCreatedEvent` is published once, the sample tree is created and a session starts

#### Scenario: Second login
- WHEN the same `sub` logs in again
- THEN the same user is used and no event is published

#### Scenario: Renamed profile
- WHEN a known `sub` logs in with a new `preferred_username`, `name` or `picture`
- THEN the same user is used and the credential metadata is updated

#### Scenario: Disabled account
- WHEN a known `sub` whose user is disabled completes the flow
- THEN no session starts and the browser is redirected to `/login?error`

#### Scenario: Any other login failure
- WHEN the user cancels at the IdP, `state` or `nonce` is missing, wrong or replayed, the ID token has a wrong issuer, audience, signature or expiry, a required claim is missing, or the IdP fails
- THEN no session is created and the browser is redirected to `/login?error` with no distinct reasons

#### Scenario: PKCE
- WHEN the authorization request is built
- THEN it carries `code_challenge_method=S256` and the token exchange sends the verifier

#### Scenario: Forged callback while signed in
- WHEN a failing callback arrives with a signed-in session cookie
- THEN that session stays valid

#### Scenario: IdP down at startup
- WHEN the application starts while the IdP is unreachable
- THEN it starts and becomes ready; only new sign-ins fail

#### Scenario: Missing configuration
- WHEN the application starts without `skills.auth.idp.issuer`, `client-id` or `client-secret`
- THEN startup fails with a message naming the missing setting

## REMOVED Requirements

### Requirement: GitHub OAuth login
Reason: skills is IdP-only (owner decision 2026-12-03). The GitHub hop belongs to the portal IdP; skills has no GitHub code, OAuth App, credentials, settings or `github` credential type. Replaced by "OIDC login".
