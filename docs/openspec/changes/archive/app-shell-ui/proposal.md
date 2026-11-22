# app-shell-ui

## Why
Phase 1 must be usable end to end: a visitor can sign in with GitHub and a signed-in user can see their account and manage language, timezone and their data. This also builds the frontend foundation every later screen uses.

## What changes
- Frontend foundation: routing, i18n (en/ru/uk), the generated API client with the CSRF header, query client, layout shell, light and dark theme.
- Login page: one "Sign in with GitHub" button; one generic message for `/login?error`; strings by device locale.
- Settings screen (the only screen behind login in this phase): account (name, avatar, sign out), language and timezone, About (frontend and server version), account data (export, delete with confirmation).
- `GET /api/v1/info` (public): server version and commit.
- Language affects system text only (labels, messages, date and number formats via `Intl`); data entered by the user is never translated.

## Not in this change
Branch and tree screens (phase 2, `tree-ui`; branch management lives on the tree screen at the root, not in settings), PWA install section, notification settings.

## Impact
Depends on `identity-github-oauth` and `settings-module` (backend). `docs/design/` gets a short design note (tokens, dark mode, layout) written first by the ui-designer agent.
