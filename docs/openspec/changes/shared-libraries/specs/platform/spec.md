# platform specification (delta: shared-libraries)

## ADDED Requirements

### Requirement: Shared libraries
The application SHALL take its OIDC login, session security, security headers, problem handling, request size limit, SPA resources and platform defaults from the portal's shared libraries `javanix-common-identity` and `javanix-common-web`, pinned to exact versions and resolved from the public static Maven repository `https://davydov-vyacheslav.github.io/javanix-infrastructure/maven` without credentials. It SHALL keep no copy of that code. Tests SHALL use `javanix-common-testkit`.

#### Scenario: Build from a clean machine
- WHEN `./gradlew build` runs on a machine with no credentials and an empty Gradle cache
- THEN the three libraries are resolved from the public repository and the build succeeds

#### Scenario: Same behaviour
- WHEN the application runs with the libraries
- THEN the headers, cookies, problem codes and probes are those required by the requirements of this specification

## MODIFIED Requirements

### Requirement: Settings keys of the platform
The platform settings of the application SHALL use the keys of the libraries: `portal.auth.idp.{issuer,internal-url,client-id,client-secret}`, `portal.apps-url` and `portal.limits.max-body-bytes` (environment variables `PORTAL_AUTH_IDP_ISSUER` and so on); the client secret is mounted as the file `portal.auth.idp.client-secret`. The per-user limits stay the application's own (`skills.limits.max-items`, `skills.limits.max-edges`). Every requirement of this specification that names `skills.auth.idp.*`, `skills.portal.apps-url` or `skills.limits.max-body-bytes` means the corresponding key above.

#### Scenario: Missing IdP setting
- WHEN the application starts without `portal.auth.idp.issuer`, `client-id` or `client-secret`
- THEN startup fails with a message naming the property

#### Scenario: Secret as a file
- WHEN the chart is rendered
- THEN the client secret is mounted as the file `portal.auth.idp.client-secret` and appears in no env var, value or ConfigMap

#### Scenario: Public information endpoint
- WHEN the application runs with `portal.security.public-get` set to `/api/v1/info`
- THEN `GET /api/v1/info` answers without a session and every other `/api/**` path needs one
