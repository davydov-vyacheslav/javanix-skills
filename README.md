# Skill Tree

Skill tree for personal development: pillars (sport, certifications, soft skills, projects), branches, groups and nodes with dependencies and statuses. Spring Boot 4 / Java 25 modular monolith + React. Decisions: [docs/ROADMAP.md](docs/ROADMAP.md); domain rules: [CLAUDE.md](CLAUDE.md).

Prerequisites: JDK 25, Node 24 (`frontend/.node-version`), Docker (for Postgres and the integration tests).

Dev loops:
1. Backend: `docker compose -f deploy/docker/docker-compose.yml up -d postgres`, then `cd backend && ./gradlew bootRun --args=--spring.profiles.active=dev`
2. Frontend (hot reload on :5173, proxies `/api` to :8080): `cd frontend && npm ci && npm run dev`
3. Single image: `cd deploy/docker && cp .env.example .env && docker compose up --build`, then http://localhost:8080

GitHub sign-in (there is no mock or dev login): create a GitHub OAuth App at https://github.com/settings/developers with homepage URL `http://localhost:8080` and callback URL `http://localhost:8080/api/v1/auth/github/callback`, then set `SKILL_GITHUB_CLIENT_ID` and `SKILL_GITHUB_CLIENT_SECRET` (in `deploy/docker/.env` for compose, or as environment variables for `bootRun`). The app fails at startup if either is empty. Sign-up is open. Test the login through the app served on http://localhost:8080 (the callback lands on the backend origin); the login starts at `/oauth2/authorization/github`.

Checks: `cd backend && ./gradlew test`; `cd frontend && npm run lint && npm run typecheck && npm test -- --run && npm run build`; `npm run api:lint` in `frontend/`.

Layout: `api/openapi.yaml` (contract), `backend/` (package `com.javanix.skill`), `frontend/`, `docs/` (ROADMAP, openspec, design), `deploy/docker/`.
