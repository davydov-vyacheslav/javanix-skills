# settings specification

Delivered by change `settings-module` (archived, phase 1).

## Requirements

### Requirement: Settings record
Every user SHALL have exactly one settings record, created together with the user: locale from the sign-up `Accept-Language` (the first of `en`, `ru`, `uk`; `en` if none matches) and timezone `UTC`. The locale is never null.

#### Scenario: Sign-up with a Russian browser
- WHEN a user signs up with `Accept-Language: ru-RU,ru;q=0.9`
- THEN `GET /settings` returns locale `ru` and timezone `UTC`

#### Scenario: Unknown language
- WHEN a user signs up with `Accept-Language: de`
- THEN the locale is `en`

### Requirement: Change settings
`PATCH /api/v1/settings` SHALL update `locale` (`en`, `ru`, `uk`) and/or `timezone` (a valid IANA zone id). An invalid value SHALL be rejected with 400 `validation` and the stored value SHALL stay unchanged.

#### Scenario: Valid change
- WHEN a user patches `timezone` to `Europe/Kyiv`
- THEN `GET /settings` returns `Europe/Kyiv`

#### Scenario: Unknown zone
- WHEN a user patches `timezone` to `Mars/Base`
- THEN the response is 400 `validation` and the zone is unchanged

### Requirement: Isolation and use by other modules
Settings SHALL be readable and writable only by their owner (404 semantics as in `identity`). Other modules SHALL read the locale and zone only through the published `SettingsService`.

#### Scenario: Two users
- WHEN user B patches settings
- THEN user A's settings are unchanged

### Requirement: Account deletion and export
The settings record SHALL be deleted with the account and SHALL be part of the account export.

#### Scenario: Export
- WHEN the user exports their data
- THEN the export contains their locale and timezone
