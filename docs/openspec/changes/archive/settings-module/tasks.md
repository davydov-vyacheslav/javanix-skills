# tasks (one per implementer run)

1. OpenAPI: `GET`/`PATCH /settings`, schema with enums and the zone format; lint passes.
2. `V001`: `user_settings`; entity, repository; the `UserCreatedEvent` listener (locale from the event, zone `UTC`); `SettingsService` and `UserSettingsView`.
3. Controller, validation (unknown locale/zone -> 400 `validation`), mapper; isolation test (every user reads and writes only own row).
4. Export contributor; test that deleting the account removes the row.
5. Fold the delta into `docs/openspec/specs/settings/spec.md`, archive, update `CLAUDE.md`.
