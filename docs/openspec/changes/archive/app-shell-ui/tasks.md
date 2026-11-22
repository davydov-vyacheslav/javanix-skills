# tasks (one per implementer run)

1. Design note in `docs/design/` (ui-designer): tokens, dark mode, layout, login and settings screens.
2. OpenAPI: `GET /info`; backend endpoint and test; frontend version injection at build.
3. Frontend foundation: router, API client with CSRF and 401 handling, query client, theme, test setup.
4. i18n: typed dictionaries en/ru/uk, effective-locale logic, `Intl` helpers.
5. Login page and the signed-out/signed-in gate; tests.
6. Settings: account section and sign out; language and timezone with auto-detect rules; tests.
7. Settings: About (versions) and account data (export, delete with confirmation); tests.
8. Fold the delta into `docs/openspec/specs/app-shell/spec.md`, archive, update `CLAUDE.md`.
