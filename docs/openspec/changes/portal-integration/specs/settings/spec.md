# settings specification (delta: portal-integration)

The settings module is unchanged except for where the sign-up locale comes from; language and timezone stay in the app's own settings and the widgets' language selector and settings panel are not adopted (language is stored by this backend and affects its server messages). Design: `design.md` 5.2 item 5.

## MODIFIED Requirements

### Requirement: Settings record
Every user SHALL have exactly one settings record, created together with the user: locale from the Accept-Language of the OIDC callback navigation (the first of `en`, `ru`, `uk`; `en` if none matches) and timezone `UTC`. The locale is never null.

#### Scenario: Sign-up with a Russian browser
- WHEN a user signs up through the IdP callback with `Accept-Language: ru-RU,ru;q=0.9`
- THEN `GET /settings` returns locale `ru` and timezone `UTC`

#### Scenario: Unknown language
- WHEN a user signs up with `Accept-Language: de`
- THEN the locale is `en`

## ADDED Requirements

### Requirement: Locale drives the shared shell
The shell strings of the shared widgets package (header, switcher, profile menu, navigation controls) SHALL use the catalogue for the user's stored locale (`en`, `ru`, `uk`); changing the locale in Settings SHALL change them at once.

#### Scenario: Locale change
- WHEN the user selects `uk` in Settings on a wide screen
- THEN the application text and the shell strings switch to Ukrainian without reload and `PATCH /settings` stores it
