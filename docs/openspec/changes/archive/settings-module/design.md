# settings-module design

`user_settings(user_id uuid primary key references users on delete cascade, locale text not null check in ('en','ru','uk'), timezone text not null, updated_at)`. One row per user, created in the same transaction as the user by a synchronous `UserCreatedEvent` listener, so a user without settings cannot exist. `PATCH` accepts `locale` and/or `timezone`; an unknown locale or a zone that `ZoneId.of` rejects is 400 `validation` and the previous value stays.

Other modules read settings only through `SettingsService` (locale, `ZoneId` of the current user). The date rule of `tree-core` ("today in the user's timezone") is `LocalDate.now(clock.withZone(zone))` with an injected `Clock`.

The locale is fixed at sign-up from the callback's `Accept-Language` (first supported of en, ru, uk, else `en`) and changeable afterwards. The timezone starts as `UTC`; the client may set the device zone while the stored one is still the default (client rule, specified in `app-shell-ui`).

Export: the module contributes `locale` and `timezone` to the account export.

## Open questions
- None blocking. Notification preferences join later through their own change.
