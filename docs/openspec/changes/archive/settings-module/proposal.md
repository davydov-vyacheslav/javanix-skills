# settings-module

## Why
Status dates default to "today in the user's timezone" (`tree-core`) and the UI language is per user. Both need a stored per-user timezone and locale.

## What changes
- Capability `settings` (new): `user_settings` with `locale` (`en` | `ru` | `uk`) and `timezone` (IANA id), `GET /api/v1/settings`, `PATCH /api/v1/settings`.
- The row is created with the user, from `UserCreatedEvent`: locale from the sign-up `Accept-Language` (`en` if unknown), timezone `UTC`.
- Published API: `SettingsService` / `UserSettingsView` (locale, `ZoneId`) for other modules; an export contributor for the account export.

## Not in this change
The settings screen and the browser-timezone auto-detection (client side, `app-shell-ui`), notification preferences.

## Impact
New module `settings` (`allowedDependencies = {"common", "api", "identity"}`), table `user_settings` in `V001`. Depends on `identity-github-oauth`.
