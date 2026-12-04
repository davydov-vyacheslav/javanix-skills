# Change: shared-libraries

Status 2026-12-04: pilot, implemented in the working tree (backend and chart). The identity, security and common code that `skills`, `pinmap` and `rwx` kept as three copies now comes from the portal's shared libraries (`infrastructure/shared`, decision `infrastructure/docs/decisions/shared-java-library.md`), published as a static Maven repository on GitHub Pages: `https://davydov-vyacheslav.github.io/javanix-infrastructure/maven` (no token).

## What changes

- **Dependencies** (exact versions in `backend/gradle/libs.versions.toml`): `com.javanix.portal:javanix-common-identity:0.1.1` (OIDC login, the session security, the security headers), `javanix-common-web:0.1.1` (problem details with stable codes, the request size limit, the SPA resources, the clock, the platform defaults) and, for tests, `javanix-common-testkit:0.1.1` (OIDC stub, Postgres, request DSL, the common ArchUnit rules).
- **Deleted from the app**: the package `identity.security` (properties, security configuration, handlers, principal, management-port guard), `identity.internal.oidc` (user service and success handler), the two identity exceptions and `ExternalProfile`, `IdentityProblemAdvice`, and in `common` the exceptions, `Problems`, `ProblemAdvice`, `RequestSizeLimitFilter`, `ApiMapping`, `Violation`; `StaticResourcesConfig` and the clock bean. Their tests live in the libraries.
- **Kept in the app**: users, credentials, `AccountService` (now implementing the one SPI `PortalAccounts`), `CurrentUserProvider`, `/me`, `/settings`, `/portal`, `/info`, the tree, the app's own limits (`skills.limits.max-items`, `max-edges`) and the tree's rule exceptions.
- **Property keys** (breaking, one step with the chart): `skills.auth.idp.*` become `portal.auth.idp.*`, `skills.portal.apps-url` becomes `portal.apps-url`, `skills.limits.max-body-bytes` becomes `portal.limits.max-body-bytes`; the public GET `/api/v1/info` is `portal.security.public-get`. Environment variables follow (`PORTAL_AUTH_IDP_ISSUER`, ...). The chart renders the new keys and mounts the client secret as the file `portal.auth.idp.client-secret` (`portal-lib` already takes the prefix as a parameter: no `portal-lib` change).
- **Observable behaviour does not change**: the policy header, `Referrer-Policy`, cookie names and flags, problem codes and shapes, the logout JSON, the management port. New and harmless: a query timeout is a 503 `timeout` problem (it was a plain 500).
- **Sessions**: the serialized principal is a new class (`com.javanix.portal.identity.UserPrincipal`), so sessions stored by an earlier build are unreadable; the app is not deployed yet.

## Not in this change

- Moving the user and credential entities, `AccountService`, `/me` and the Flyway tables into a library (step 2, after the schema is frozen).
- `pinmap` and `rwx` (wired after this pilot; `rwx` first needs Spring Boot 4.2).
