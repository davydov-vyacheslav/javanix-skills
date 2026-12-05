# Skill Tree

Skill tree for personal development: pillars (sport, certifications, soft skills, projects), branches, groups and nodes with dependencies and statuses. Spring Boot 4.2 / Java 25 modular monolith + React. Decisions: [docs/ROADMAP.md](docs/ROADMAP.md); domain rules: [CLAUDE.md](CLAUDE.md).

Prerequisites: JDK 25, Node 24 (`frontend/.node-version`), Docker (for the integration tests and the image).

Sign-in is through the portal's identity provider (OIDC); there is no mock or dev login and no GitHub OAuth App of this repository. There is no Docker Compose stack: the local path is the portal's k3d cluster (IdP and Postgres) with the app on the host, described step by step in [docs/dev-notes.md](docs/dev-notes.md) (including the npm token for the widgets package, kept in the macOS Keychain).

Dev loops:
1. Backend: start the portal's local cluster (`infrastructure/scripts/local/up.sh` in the portal repo), forward the database with `infrastructure/scripts/local/db-forward.sh skills`, load `deploy/local/.env` (copy of `deploy/local/.env.example`) and the printed `SPRING_DATASOURCE_*` exports, then `cd backend && ./gradlew bootRun`. Sign in on http://skills.localhost:8080 (the callback lands on the backend origin).
2. Frontend (hot reload on :5173, proxies `/api` to :8080; serves only the signed-out page, because the sign-in callback lands on :8080): `cd frontend && npm ci && npm run dev`
3. Image: `docker build -f deploy/Dockerfile --secret id=npm_token,env=NODE_AUTH_TOKEN .` (the optional install of the chart in k3d is in the dev notes).

Checks: `cd backend && ./gradlew test`; `cd frontend && npm run lint && npm run typecheck && npm test -- --run && npm run build`; `npm run api:lint` in `frontend/`.

Layout: `api/openapi.yaml` (contract), `backend/` (package `com.javanix.skill`), `frontend/`, `docs/` (ROADMAP, openspec, design), `deploy/` (Dockerfile, chart, CI scripts, local files).

## License

GNU Affero General Public License v3.0 or later (AGPL-3.0-or-later), see `LICENSE`.
