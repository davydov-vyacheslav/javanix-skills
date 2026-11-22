# app-shell specification

Delivered by change `app-shell-ui` (archived, phase 1).

## Requirements

### Requirement: Login page
The SPA SHALL show a signed-out visitor only a login page with one "Sign in with GitHub" button that navigates to `/oauth2/authorization/github`. A `/login?error` return SHALL show one generic failure message.

#### Scenario: Signed-out visit
- WHEN `GET /me` returns 401
- THEN only the login page is shown

#### Scenario: Failed login
- WHEN the browser returns to `/login?error`
- THEN one generic failure message and the sign-in button are shown

### Requirement: Language of system text
The UI language SHALL be the stored user locale once settings are loaded, and the device locale (`en`, `ru`, `uk`, English fallback) before that, on the login page and when settings fail to load. The language SHALL affect only system text and `Intl` formats; data entered by the user SHALL NOT be translated. Server errors SHALL be shown by translating their `code`.

#### Scenario: Russian device, signed out
- WHEN the device locale is `ru-RU` and nobody is signed in
- THEN the login page is in Russian

#### Scenario: Choose language
- WHEN the user selects `uk` in Settings
- THEN the UI switches to Ukrainian at once without reload and `PATCH /settings` stores it

#### Scenario: User data stays as typed
- WHEN the language changes
- THEN titles and details entered by the user are unchanged

### Requirement: Settings screen
Settings SHALL show, in order: Account (name, avatar or initials, Sign out), Language and timezone, About, Account data. On a wide screen the content column SHALL stay narrow and centered.

#### Scenario: Sign out
- WHEN the user taps Sign out
- THEN the session is cleared and the login page is shown

### Requirement: Timezone detection
The client SHALL send the device timezone automatically only while the stored zone is the default `UTC` and the device zone differs, and SHALL NOT overwrite another stored zone. After the user explicitly chooses `UTC` on a device it SHALL NOT auto-detect on that device.

#### Scenario: First sign-in
- WHEN a new user (stored zone `UTC`) opens the app on a device in `Europe/Kyiv`
- THEN the stored zone becomes `Europe/Kyiv`

#### Scenario: Stored zone is kept
- WHEN the stored zone is `Europe/London` and the device zone is `Asia/Tokyo`
- THEN nothing is sent

#### Scenario: Explicit UTC
- WHEN the user selects `UTC` on a device in `Europe/Kyiv` and reopens the app
- THEN the stored zone stays `UTC`

### Requirement: About and versions
Settings SHALL show the frontend version and the server version with commit (`GET /api/v1/info`, unauthenticated, nothing else).

#### Scenario: Versions shown
- WHEN the user opens Settings
- THEN both versions are displayed

### Requirement: Account data section
Settings SHALL offer "Export my data" (downloads the JSON from `GET /me/export`) and "Delete account" (`DELETE /me`) behind a confirmation dialog that states the deletion is permanent. A failed export or delete SHALL show an inline error and change nothing.

#### Scenario: Delete confirmed
- WHEN the user confirms the dialog
- THEN `DELETE /me` is called and the login page is shown

#### Scenario: Delete cancelled
- WHEN the user cancels the dialog
- THEN nothing is deleted

#### Scenario: Delete fails
- WHEN the confirmed delete fails
- THEN the dialog stays open with an error and the account is unchanged
