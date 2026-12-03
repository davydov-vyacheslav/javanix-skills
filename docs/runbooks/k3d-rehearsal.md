# k3d rehearsal checklist (task C5, run by the owner)

Goal: prove the whole chain on the portal's k3d before the first production deploy. The host is `skills.localhost:9000` (resolves to loopback, no `/etc/hosts`; separate cookies from rwx). Cluster steps: `docs/dev-notes.md`; install: `helm upgrade --install skills deploy/chart -n skills -f deploy/local/values-local.yaml --wait`.

Already verified by the agent on 2026-12-03 (arm64 k3d): release installs and is Ready; `/me`, `/info`, `/portal` answer; `GET /oauth2/authorization/idp` redirects to the IdP with client `skills`, PKCE and the callback `http://skills.localhost:9000/api/v1/auth/oidc/callback`; IdP scaled to 0 and skills restarted: the pod starts and stays Ready, an existing session keeps working (login itself needs the IdP); cold pod 200Mi; footprint runs in `docs/footprint.md`.

## Owner checklist (browser)

1. Open `http://skills.localhost:9000`, sign in through the IdP (GitHub hop). Expect: the tree screen, the widgets shell with the app switcher and the rail.
2. A new user (a GitHub account not seen before, or delete the account in settings and sign in again): gets the English sample tree and settings (language and timezone from the browser).
3. Sign out from the shell: expect the IdP end-session page and a return to the signed-out state; then open `http://rwx.localhost:9000` (or the rwx host): you must be signed out of the IdP as well (logout ends both sessions). Known open item P1: the IdP end-session fix; if it fails here, note it there.
4. SSO: sign in to rwx first, then open skills: no password prompt (IdP session).
5. IdP down: `kubectl -n idp scale deploy/auth-server --replicas=0`, then `kubectl -n skills rollout restart deploy/skills`. Expect the pod Ready, the signed-in browser keeps working, a new login shows an error and not a hang. Restore with `--replicas=1`.
6. Stale hint: leave a signed-in tab for more than a day (or shorten the IdP session in values), press Sign out: expect a clean return, no error page.
7. App switcher (header): lists RWX and Skill Tree from `http://apps.localhost:9000/apps.json` (the manifest `infrastructure/envs/local/apps-json.yaml`, applied by `up.sh`); the current app is marked. Production needs the portal's real `apps.json` in `portal.appsUrl`.
8. Rail and flyouts at 768px and above; below 768px the shell hides the rail (the map is desktop-first).
9. `kubectl -n skills top pod` after a few minutes of use: expect about 200 to 270Mi; limit 352Mi.
10. Grafana (`localhost:3000`, admin/admin): the Skill Tree tile on the portal overview, the JVM dashboard with All instances, logs in VictoriaLogs.

Record the result (pass or the failing step) in `docs/openspec/changes/portal-integration/status.md`; task O2 follows.
