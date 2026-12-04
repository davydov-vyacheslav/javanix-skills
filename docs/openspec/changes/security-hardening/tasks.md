# Tasks: security-hardening

- [x] S1 Proposal and spec deltas (`platform`, `identity`, `tree`)
- [x] B1 `SecurityConfig`: full CSP, `Referrer-Policy: no-referrer`, whitelist for the logged OAuth error code, cookie `Max-Age` from `spring.session.timeout`
- [x] B2 `common`: `Limits`, `PayloadTooLargeException`, `RequestSizeLimitFilter`, `LimitReachedException`, handlers in `ProblemAdvice`; `PlatformConfig` registers `Limits`
- [x] B3 Per-user limits in `ItemService` and `TreeService`
- [x] B4 Contract: codes and responses `payload_too_large`, `limit_reached`
- [x] B5 Tests: Secure cookies behind a proxy, management port, CSP and `Referrer-Policy`, body filter, limits, parallel creates
- [x] V1 `./gradlew test` green (277 tests); `check-shared-copies.sh` run and the allow-list updated for pinmap's intended differences (rwx still differs until its own hardening)
