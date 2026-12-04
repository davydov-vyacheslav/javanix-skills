# identity specification (delta: shared-libraries)

## MODIFIED Requirements

### Requirement: Account provider for sign-in
The application SHALL implement the library's account SPI (`PortalAccounts.loginOrCreate(profile, signUpLocale)`): a known identity refreshes its credential and returns the user, an unknown one creates the user and the credential in one transaction and publishes `UserCreatedEvent`, a disabled user is refused. The library validates the ID token, builds the session and the logout; the user and credential tables stay the application's.

#### Scenario: First sign-in
- WHEN a user returns from the IdP with a `sub` the application has not seen
- THEN a user and an `oidc` credential are created, `UserCreatedEvent` carries the sign-up locale and a session starts

#### Scenario: Disabled user
- WHEN a disabled user returns from the IdP
- THEN the login fails generically and no session is created
