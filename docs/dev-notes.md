# Dev notes

Local setup and manual checks that automated tests cannot do.

## Access to the widgets package

The frontend depends on `@javanix-portal/widgets`, published to GitHub Packages (`npm.pkg.github.com`), which asks for a token even for a public package. `npm ci` and `docker build` need one in `NODE_AUTH_TOKEN` (`frontend/.npmrc` reads it). The dependency (widgets 0.1.3) is in `frontend/package.json`, so every install and image build needs the token.

1. Create a classic personal access token with the single scope `read:packages` (GitHub, Settings, Developer settings).
2. Keep it out of plain text files. On macOS put it in the Keychain once and read it when the shell starts:
   - store: `security add-generic-password -a "$USER" -s npm-github-read -w` (it prompts for the token);
   - `~/.zshrc`: `export NODE_AUTH_TOKEN=$(security find-generic-password -a "$USER" -s npm-github-read -w 2>/dev/null)`.
3. Check: `cd frontend && npm view @javanix-portal/widgets version`.
4. Docker build: `docker build -f deploy/Dockerfile --secret id=npm_token,env=NODE_AUTH_TOKEN .` (the token is a BuildKit secret and reaches no layer).
5. CI: the package must grant this repository access (the package's settings, Manage Actions access, role Read); then `secrets.GITHUB_TOKEN` is enough and no secret is stored in the repository.

## Setup

One path: the portal's local cluster (k3d) provides the IdP and the Postgres; the app runs on the host with `bootRun`. There is no compose stack and no database of its own. Prerequisites: Docker, k3d, kubectl, helm, JDK 25 and Node 24.

Dependency: this path needs the portal-side local entries (portal tasks P2 to P5: client `skills`, database `skills` with the Secrets `pg-skills` and `skills-db`, namespace `skills` labelled `portal.dev/db-access=true` and `portal.dev/idp-client=true`). Until they exist the steps below do not work end to end.

1. In the portal repo (`proj-javanix-portal`): `infrastructure/scripts/local/up.sh`. It needs a GitHub OAuth App owned by the IdP in the git-ignored `infrastructure/scripts/local/.env` (the portal's README has the steps). It is idempotent; re-run it to pick up new entries. The IdP is then on `http://localhost:9000`.
2. In this repo: `cp deploy/local/.env.example deploy/local/.env` (git-ignored). Set `PORTAL_AUTH_IDP_CLIENT_SECRET`, the plain secret of client `skills`: `kubectl -n skills get secret skills-oidc -o jsonpath='{.data.client-secret}' | base64 -d`.
3. Terminal 1: `infrastructure/scripts/local/db-forward.sh skills` (portal repo). It forwards `svc/postgres-rw` of namespace `persistence` to `127.0.0.1:5432` and prints `export SPRING_DATASOURCE_URL/USERNAME/PASSWORD=...` read from the Secret `pg-skills`. Leave it running. It uses the current kubectl context: make sure it is the k3d one.
4. Terminal 2, from the repo root: `set -a; . deploy/local/.env; set +a`, paste the exports from terminal 1, then `cd backend && ./gradlew bootRun`. No profile is needed. For the built frontend run `cd frontend && npm ci && npm run build` and add `-PfrontendDist=../frontend/dist` to the `bootRun` command.
5. Open `http://skills.localhost:8080` (not `localhost:8080`, which rwx uses; client `skills` needs this redirect URI, P2) and sign in through the IdP. The OIDC callback lands on the backend origin, so `npm run dev` (5173) serves only the signed-out page; use it for UI work that needs no session.

Tests do not use any of this: they run on Testcontainers (a real Postgres started from Docker) and need only Docker, never the k3d database.

### Reset the database

`V001` is edited in place until the first deploy. After such an edit the local database must be recreated, or Flyway rejects the checksum. Stop the app, then:

```
kubectl -n persistence exec postgres-1 -- psql -U postgres -c 'DROP DATABASE skills WITH (FORCE)'
kubectl -n persistence exec postgres-1 -- psql -U postgres -c 'CREATE DATABASE skills OWNER skills'
```

The role and the Secrets survive. Start the app again; Flyway applies `V001`. The next sign-in creates a new user with a new sample tree.

DB access: `kubectl -n persistence exec postgres-1 -- psql -U postgres -d skills -c "<sql>"`.

### Cookie collision with rwx

rwx and skills both use the cookies `SESSION` and `XSRF-TOKEN`, and cookies ignore ports, so skills' host `bootRun` is opened on `http://skills.localhost:8080` while rwx stays on `http://localhost:8080` (different hosts, separate cookie jars); both can also be installed in k3d (`rwx.localhost`, `skills.localhost`).

### Full chart in k3d (optional)

```
docker build -f deploy/Dockerfile -t localhost:5001/skills:dev --secret id=npm_token,env=NODE_AUTH_TOKEN .
docker push localhost:5001/skills:dev
helm upgrade --install skills deploy/chart -n skills -f deploy/local/values-local.yaml --wait
```

Browser: `http://skills.localhost:9000`. The Secrets `skills-db` and `skills-oidc` must exist in namespace `skills` (created by `up.sh`, tasks P4 and P5). Not yet run end to end; it waits for the portal entries.

## Checks on a real device

Not covered by automated tests, planned for after the first deploy (HTTPS needed for the iPhone):

- the tree screen on a phone: pinch zoom, the detail sheet, safe areas;
- screen readers (VoiceOver) on the map and the sheet;
- sign-in inside the home-screen app once phase 4 installs one: the cross-origin hop to the IdP and back.
