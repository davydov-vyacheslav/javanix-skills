# app-shell-ui design

## Frontend foundation
React + TS + Vite, Tailwind, TanStack Query, `openapi-fetch` over the generated types. A middleware adds `X-XSRF-TOKEN` (from the cookie) to non-GET calls and turns a 401 into the signed-out state. A minimal router: `/login` (public), `/settings` and `/` (the tree arrives in phase 2; until then `/` redirects to settings). Strings live in per-language dictionaries (en, ru, uk, English fallback); keys are typed so a missing translation fails the type check. Server errors carry `code` only; the client maps codes to translated text. Dates and numbers use `Intl` with the effective locale.

## Language
Effective locale: the stored user locale once settings are loaded; the device locale (en, ru, uk, else en) before that, on the login page and when settings fail to load. Changing the language in settings is stored via `PATCH /settings` and applied without reload. Nothing the user typed is translated.

## Login page
Signed-out visit (`GET /me` is 401) shows only this page: title, one GitHub button navigating to `/oauth2/authorization/github`. `/login?error` shows one generic failure text and the same button. After login the browser lands on `/`.

## Settings screen
One screen, narrow centered column on wide screens, sections in order: Account (name, avatar or initials, Sign out), Language and timezone (native selects; the languages are named in their own language), About (versions), Account data (Export my data, Delete account).
- Timezone auto-detect: the client sends the device zone only while the stored zone is still the default `UTC` and the device zone differs; it never overwrites another stored zone; after an explicit choice of `UTC` on a device it does not auto-detect there; a "Use this device's timezone" action appears when they differ.
- Delete account: confirmation dialog stating it is permanent; on a failed delete the dialog stays open with an error.
- About: frontend version (injected at build as `VITE_APP_VERSION`) and server version with commit from `GET /api/v1/info`. A mismatch is shown plainly (it becomes the stale-cache signal once the PWA exists).

## Info endpoint
`GET /api/v1/info` returns `{version, commit}` from the Gradle build info, no authentication, no other data. `/actuator/info` is not used by the client because in production the management port is separate.

## Open questions
- None blocking. Visual tokens and the exact layout come from the design note.
