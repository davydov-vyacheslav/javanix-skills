# platform specification (new capability, delta: portal-integration)

Deployment on the owner's portal, local development against it, the runtime surface the platform sees, and the memory footprint. Design: `design.md` sections 6 and 7. Contract with the platform: `docs/infra-contract.md` version 1.

## ADDED Requirements

### Requirement: Deployment on the portal
The Helm chart `deploy/chart` SHALL be built on the `portal-lib` library chart (Deployment, Service and Ingress from the library; non-secret settings in a ConfigMap rendered as Spring configuration; secrets mounted as files named after the Spring property they set and imported with `configtree:`), SHALL run one replica (`values.schema.json` rejects more), use the `Recreate` strategy, and SHALL be released together with the image: the chart `version` and `appVersion` equal the release tag and the default image tag is `Chart.appVersion`. It SHALL contain no database, no backup job, no monitoring objects and no secret values; no secret SHALL appear in values, the ConfigMap or the environment. The database SHALL be database `skills` with role `skills` of the platform's PostgreSQL cluster, reached through the Secret `skills-db` (keys `username`, `password`) and non-secret host, port and name values; the application SHALL use the schema `public` of its own database. The OIDC client secret SHALL come from the Secret `skills-oidc` mounted as the file `skills.auth.idp.client-secret`. Deployment SHALL be a `helm upgrade --install` of the OCI chart with the version pinned (never a moving tag). The namespace SHALL be `skills` (release, chart, database, role and image are named `skills`), labelled `portal.dev/db-access=true` (and `portal.dev/idp-client=true` for the in-cluster IdP calls). A NetworkPolicy SHALL admit ingress on 8080 only from the ingress controller namespace. The contract with the platform is `docs/infra-contract.md` version 1.

#### Scenario: More than one replica
- WHEN the chart is rendered with `replicaCount: 2`
- THEN the values schema rejects it

#### Scenario: Secrets are files
- WHEN the chart is rendered with the existing Secret names
- THEN the Deployment mounts the secrets as files `spring.datasource.username`, `spring.datasource.password` and `skills.auth.idp.client-secret`, no secret value or env var for a secret exists, and the ConfigMap holds only non-secret settings

#### Scenario: No database objects
- WHEN the chart is rendered with any values
- THEN it contains no StatefulSet, CronJob, PersistentVolumeClaim or Secret

#### Scenario: One version
- WHEN CI packages the chart for tag `v1.2.3`
- THEN the chart `version` and `appVersion` are `1.2.3` and the default image is `ghcr.io/davydov-vyacheslav/skills:1.2.3`

#### Scenario: Static checks
- WHEN CI runs on a change to the chart, backend, frontend or contract
- THEN the platform's `chart-static` workflow lints, renders and validates the chart with `helm lint` and `kubeconform`, refuses the forbidden kinds and runs the app-specific schema checks

### Requirement: Management port and probes
The application SHALL serve the actuator on a separate management port (8081, container-only, never behind the Ingress) with only the `health` probe groups and `prometheus` exposed; liveness SHALL be `/actuator/health/liveness` and readiness `/actuator/health/readiness`, both used on that port by the chart (startup probe on readiness). `/actuator/**` on the public port SHALL be not found. Metrics SHALL carry the tags `application=skills` and `version`. Logs SHALL be one JSON object per line on stdout (Elastic Common Schema) without secrets, tokens or user-entered text above DEBUG.

#### Scenario: Probes
- WHEN the pod runs with `MANAGEMENT_SERVER_PORT=8081`
- THEN readiness and liveness answer on 8081 and `/actuator/health` on 8080 is 404

#### Scenario: Metrics
- WHEN a scraper in an allowed namespace reads `/actuator/prometheus` on 8081
- THEN JVM, process, HTTP server and Hikari series are returned

#### Scenario: AOT image keeps the management server
- WHEN the AOT-built image starts with `MANAGEMENT_SERVER_PORT=8081`
- THEN the management server and its security chain exist (the CI image smoke step passes)

### Requirement: Portal runtime configuration
The application SHALL read `skills.portal.apps-url` (public URL of the portal `apps.json`, empty when there is no switcher) and expose it to the signed-in client through `GET /api/v1/portal` (`{appsUrl}`, nullable, 401 without a session). Runtime configuration SHALL NOT be baked into the frontend build, because one image is promoted between environments.

#### Scenario: Configured
- WHEN `skills.portal.apps-url` is set and a signed-in client calls `GET /api/v1/portal`
- THEN the response is 200 with that URL

#### Scenario: Not configured
- WHEN the property is empty
- THEN `appsUrl` is null

#### Scenario: Signed out
- WHEN the call has no session
- THEN the response is 401

### Requirement: Content security policy for images
Every response SHALL carry a `Content-Security-Policy` header whose `img-src` allows `'self'`, `data:`, `https://avatars.githubusercontent.com` (the IdP `picture` claim is a GitHub avatar URL) and, when `skills.portal.apps-url` is set, the origin of that URL (the icons of the app switcher live next to `apps.json`), and which sets `object-src 'none'`, `base-uri 'self'` and `frame-ancestors 'none'`. Script, style and connect directives are not set in this change.

#### Scenario: Header present
- WHEN any response (page, API, 404) is returned
- THEN it has the policy header with the image sources above

#### Scenario: Portal origin
- WHEN `skills.portal.apps-url` is `https://auth.example.com/apps.json`
- THEN `img-src` contains `https://auth.example.com`

### Requirement: Local development against the real IdP
Local runs SHALL use the real portal IdP and the portal's CNPG database (the k3d environment of `infrastructure/scripts/local/up.sh`, the database reached from a host `bootRun` through the portal's `db-forward.sh skills`): there SHALL be no dev login, mock user or authentication switch, and the repository SHALL contain no docker compose files and no standalone Postgres for local runs. Automated tests SHALL keep using Testcontainers with real Postgres and never the portal's database. `docs/dev-notes.md` SHALL document the one supported path, including the reset after an edit of `V001` and that rwx and skills share the cookie names `SESSION` and `XSRF-TOKEN` on `localhost`.

#### Scenario: No IdP
- WHEN the application is started without the `skills.auth.idp.*` settings
- THEN startup fails with a message naming the missing setting

#### Scenario: No compose files
- WHEN the repository is searched for docker compose files
- THEN none exist

### Requirement: Image and release
The image SHALL be built by CI from `deploy/Dockerfile` for `linux/amd64` as `ghcr.io/davydov-vyacheslav/skills`: a jlink-minimised Java runtime on `alpine:3`, run as numeric uid 10001, with the Spring AOT output, the flag set of the footprint requirement in `JAVA_TOOL_OPTIONS`, OCI labels (source, version, revision) and the ports 8080 and 8081. Tags SHALL be `X.Y.Z` and `X.Y` on a release tag `vX.Y.Z`, `edge` and `sha-<7>` on a push to `main`, and never `latest`. The version SHALL come from one script (`deploy/ci/version.sh`) used by CI and local builds. The npm token for the widgets package SHALL be a BuildKit secret.

#### Scenario: Release tag
- WHEN tag `v1.2.3` is pushed
- THEN the image `skills:1.2.3` and the chart `skills` version `1.2.3` are published to GHCR and the Settings About line shows `1.2.3`

#### Scenario: Pull request
- WHEN CI runs on a pull request
- THEN the image is built and smoke-tested but not pushed

#### Scenario: Image smoke
- WHEN the built image runs against a Postgres service with dummy IdP settings
- THEN readiness is UP on 8081, `GET /api/v1/info` is 200, `GET /api/v1/me` is 401 and `GET /oauth2/authorization/idp` redirects to the configured issuer

### Requirement: Memory footprint
The container SHALL run the measured flag set (Spring AOT, `-XX:+UseSerialGC`, a `-Xmx` cap, `-Xss512k`, caps for metaspace, code cache and direct memory, `-XX:TieredStopAtLevel=1`, `-XX:+ExitOnOutOfMemoryError`), a small Hikari pool and capped Tomcat threads, defined once in the Dockerfile with the chart's `javaOpts` as an optional override. The final values, and the chart memory request and limit, SHALL be taken from a recorded measurement (RSS idle and after load on the documented dataset) and SHALL be re-measured after a Boot or JDK upgrade. The proposed target is about 200 MB RSS after load with a ceiling of 250 MB, to be confirmed after the measurement. AOT cache and native images SHALL NOT be used.

#### Scenario: Measured limits
- WHEN the chart sets the memory request and limit
- THEN they equal the values derived from the recorded soak peak and median (request = median, limit = peak x 1.25, rounded up to 32Mi)

#### Scenario: Out of memory
- WHEN the heap or metaspace is exhausted
- THEN the JVM exits and Kubernetes restarts the container

#### Scenario: Tree read under load
- WHEN the documented load runs against the tuned image on the documented dataset
- THEN there are no errors or out-of-memory events and RSS after the soak is within the confirmed target
