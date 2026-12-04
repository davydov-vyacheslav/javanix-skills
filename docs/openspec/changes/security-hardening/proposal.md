# Change: security-hardening

Status 2026-12-04: proposed and implemented in the working tree (backend only). The hardening done in `service-pinmap` (review of 2026-12-04) is brought to this app, because the identity and security code is a copy and a fix belongs in all three copies (`infrastructure/scripts/check-shared-copies.sh` guards it).

## What changes

- **Content-Security-Policy**: a full policy instead of `img-src` only: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: <avatar CDN> <apps.json origin>; font-src 'self' data:; connect-src 'self' <apps.json origin>; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`, plus `Referrer-Policy: no-referrer`. The SPA loads nothing else (checked: no third-party host, no blob or worker, no inline script, no web font; the widgets shell fetches `apps.json` and shows its icons and the avatar).
- **Login failure log**: the OAuth error code is logged only when it is one of the standard codes; anything else is `other` (the value comes from the request).
- **Session cookie**: `Max-Age` is the session timeout (`spring.session.timeout`, 30 days), not a second constant.
- **Request body limit**: a body above `skills.limits.max-body-bytes` (1 MiB) is answered 413 `payload_too_large` before the security chain reads it, by the announced length and, for a body of unknown length, while it is read.
- **Per-user limits**: items (groups and nodes, the root included) and edges per user are bounded (`skills.limits.max-items` 1000, `max-edges` 3000); a create beyond it is 422 `limit_reached`; repeating a create that succeeded is not a new item.
- **Races**: audited, no code change needed (see design below); a parallel-create test proves it.
- **Tests**: `Secure` on `SESSION` and `XSRF-TOKEN` behind `X-Forwarded-Proto: https`, the actuator on a real management port and nothing of it on the app port, the policy and `Referrer-Policy` on a public and a protected response, the body filter, the limits.
- **Contract** (additive): codes `payload_too_large` (413) and `limit_reached` (422) and their responses.

## Design notes

- Race audit of the create paths with client-generated ids: `ItemEntity` has a `@Version`, so Spring Data treats a new instance as new (`persist`, not `merge`); every create takes the user's root-row lock first, so creates of one user run one at a time and a repeat is answered idempotently; two different users racing with the same new id meet the primary key, which `TreeProblemAdvice` already answers 409 `id_conflict` (test `ConcurrencyTests`). Edges are created under the same lock. Nothing to fix; `ParallelCreateTests` pins the behaviour.
- The accepted differences from pinmap: no `worker-src` or `blob:` (no map), no city search limits, no share links.

## Not in this change

- Frontend texts for the two new codes (the client falls back to a generic message for an unknown code): a frontend task.
- A rate limit at the ingress and pagination of the tree read (the tree is bounded by the limits).
