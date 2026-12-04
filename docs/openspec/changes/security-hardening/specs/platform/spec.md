# platform specification (delta: security-hardening)

## MODIFIED Requirements

### Requirement: Content security policy for images
Renamed "Content security policy". Every response (page, API, 404) SHALL carry a `Content-Security-Policy` header with `default-src 'self'`, `script-src 'self'`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data: https://avatars.githubusercontent.com` (the IdP `picture` claim is a GitHub avatar URL) plus the origin of `skills.portal.apps-url` when it is set (the icons of the app switcher live next to `apps.json`), `font-src 'self' data:`, `connect-src 'self'` plus the same origin (the shell fetches `apps.json`), `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` and `frame-ancestors 'none'`. Every response SHALL also carry `Referrer-Policy: no-referrer`. The policy SHALL name no host besides the avatar CDN and the `apps.json` origin.

Verified by backend tests.

#### Scenario: Header present
- WHEN any response (page, API, 404) is returned
- THEN it has the policy header with the directives above and `Referrer-Policy: no-referrer`

#### Scenario: Portal origin
- WHEN `skills.portal.apps-url` is `https://auth.example.com/apps.json`
- THEN `img-src` and `connect-src` contain `https://auth.example.com`

#### Scenario: No other host
- WHEN the policy is read
- THEN the only hosts in it are `https://avatars.githubusercontent.com` and the `apps.json` origin

## ADDED Requirements

### Requirement: Request body limit
A request with a body (POST, PUT, PATCH) larger than `skills.limits.max-body-bytes` (default 1048576) SHALL be answered 413 with the problem code `payload_too_large` before anything reads the body: by the announced `Content-Length`, and for a body of unknown length (chunked) while it is read. The check SHALL run ahead of the security chain, so an anonymous request cannot make the server buffer a large body either. Requests without a body are not limited.

#### Scenario: Announced length
- WHEN a PUT announces a body above the limit
- THEN the response is 413 `payload_too_large` and the handler is not reached

#### Scenario: Unknown length
- WHEN a body without a `Content-Length` grows past the limit while it is read
- THEN the request is rejected with 413 `payload_too_large`

#### Scenario: At the limit
- WHEN a body is exactly the limit
- THEN it is accepted

### Requirement: Management port in a test
The actuator on a real management port SHALL be covered by a test with a real server: the probes and Prometheus answer on that port, and the app port answers none of them.

#### Scenario: Two ports
- WHEN the application runs with `management.server.port` set
- THEN `/actuator/health`, `/actuator/health/liveness`, `/actuator/health/readiness` and `/actuator/prometheus` answer 200 on the management port, and on the app port they answer 401 or 404, never 200
