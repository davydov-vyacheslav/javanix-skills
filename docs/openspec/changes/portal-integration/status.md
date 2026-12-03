# Status: portal-integration (2026-12-03)

What is done is ticked in `tasks.md`; this lists only what remains, by who must act. The change stays unarchived until E1 (the k3d rehearsal) passes.

## Owner
- **Release plumbing**: push, tag `vX.Y.Z`, make the GHCR packages `skills` (image) and `charts/skills` (chart) public after the first push (package settings; CI cannot); grant the widgets package Actions access to this repository (P6); release of the widgets package if a newer version is needed.
- **Portal prerequisites** (infrastructure repo): P1 IdP end-session fix (blocks the first deploy and exit criterion 1), P2 client `skills` (local and production), P3 namespace `skills` with both labels, P4 database `skills` and Secrets `pg-skills`, `skills-db`, P5 local wiring in `up.sh`, P7 production values, DNS, certificate, sealed secrets, `apps.json` entry, who runs `helm upgrade --install`.
- **Decisions**: O1 (memory target, decisions A to H, repository name, rwx and skills together locally, who runs helm), M6 is decided: 200 to 250 MB RSS after load (200 desired, 250 ceiling), owner, 2026-12-03; amended the same day (option A): measured 267 MB, ceiling about 270 MB, re-measure on amd64 after the first deploy; chart request 288Mi, limit 352Mi.
- **Runs**: E1 rehearsal on k3d (O2) and the first deploy.

## Agents
- **M0, M4**: dropped (owner, 2026-12-03): the footprint harness and notes were removed; performance and load tests are to be done centrally for the portal (`infrastructure/TODO.md`). **M7** re-check of the chart requests on amd64 after the first deploy: `kubectl -n skills top pod`.
- **F5** ux-reviewer pass of the shell and the tree screen; **F6** and **B4** re-check after the fixes.
- **C5** write the k3d install steps and the E1 checklist (owner runs them); **C2** first real CI run is the owner's push, agents fix what it shows.
- **D1 rest**: update `docs/design/design-system.md`, then archive the change after B4, F5, F6, M7, E1.

## Next UI change (owner approved 2026-12-03, to start after the F5 review)
Move the branch filter chips of the tree screen into the shell's left panel from 768px: a new sidebar slot in `@davydov-vyacheslav/widgets` `AppShell` (screen-specific block under the navigation, expanded sidebar shows a vertical list of branches with swatch and `aria-pressed`; the collapsed rail shows swatch dots as buttons), filter state lifted or portalled from `TreePage`; below 768px the chips stay on the map. Needs its own OpenSpec change (tree-ui delta: the 44px, focus and reset-to-All rules hold in both layouts; widgets: slot API, tests, README, tag release; rwx can reuse the slot for list filters). Cheaper fallback not chosen: a vertical chip column inside the map region.

- **TODO (owner decision 2026-12-03)**: the install section in settings (as in rwx) is not done now; it comes with phase 4 (PWA and offline): manifest, real icons (the switcher icon on `apps.localhost` is interim), service worker that skips `/api/`, `/oauth2/`, `/actuator` and the cross-origin `apps.json`, then the "Install" section in settings.
