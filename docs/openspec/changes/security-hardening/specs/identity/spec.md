# identity specification (delta: security-hardening)

## MODIFIED Requirements

### Requirement: Sessions and CSRF
The system SHALL use server-side sessions with an opaque id in an HttpOnly, SameSite=Lax cookie (Secure except on localhost) and a 30-day rolling idle timeout. The cookie is written once, when the session is created, and its `Max-Age` SHALL be the session timeout (`spring.session.timeout`): the cookie of a session lives 30 days from sign-in, after which the user signs in again (the IdP session usually makes that silent). Mutating requests SHALL require a CSRF token in `X-XSRF-TOKEN`; GET requests SHALL NOT. CORS SHALL NOT be enabled. Behind a proxy that terminates HTTPS (`X-Forwarded-Proto: https`) the `SESSION` and `XSRF-TOKEN` cookies SHALL be `Secure`; over plain http (local development) they SHALL NOT be.

#### Scenario: Missing CSRF token
- WHEN an authenticated POST has no valid CSRF token
- THEN the response is 403 problem `csrf` and nothing changes

#### Scenario: Secure behind a proxy
- WHEN the sign-in starts and ends with `X-Forwarded-Proto: https`
- THEN `SESSION` is `Secure`, `HttpOnly`, `SameSite=Lax` with `Max-Age` equal to the session timeout, and `XSRF-TOKEN` is `Secure`

#### Scenario: Plain http
- WHEN the same happens over plain http
- THEN neither cookie is `Secure`

## ADDED Requirements

### Requirement: Safe login failure log
A failed login SHALL log the exception class and the OAuth error code only when the code is one of the standard OAuth 2.0 and OpenID Connect codes; any other value (it can come from the request) SHALL be logged as `other`. Messages and provider bodies SHALL NOT be logged.

#### Scenario: Known code
- WHEN the callback carries `error=access_denied`
- THEN the log line carries `access_denied`

#### Scenario: Forged code
- WHEN the callback carries an arbitrary `error` value or one with line breaks
- THEN the log line carries `other`
