# Tasks: shared-libraries

- [x] S1 Proposal and spec deltas (`platform`, `identity`)
- [x] B1 Gradle: the repository, the catalog pins, the three dependencies
- [x] B2 Delete the copies the libraries own; `AccountService` implements `PortalAccounts`; imports of `UserPrincipal`, `ExternalProfile` and the exceptions; `Limits` keeps items and edges only
- [x] B3 Properties: `application.yaml`, test properties and tests use `portal.*`; `portal.security.public-get`
- [x] B4 (218 tests; the 59 removed ones live in the libraries) Tests: the test kit from the library, the moved tests removed, `ArchitectureTests` on `PortalArchitectureRules`, `ModulesTests` green
- [x] B5 (bootJar with processAot, docker build resolving the libraries from the public URL, image-smoke passed, observable behaviour compared) `bootJar` with AOT, `docker build`, `deploy/ci/image-smoke.sh`
- [x] C1 (helm lint, template, kubeconform, chart-checks) Chart: ConfigMap keys, the secret file name, `values-ci`, chart checks, `image-smoke.sh` and `.env.example` names; `helm lint`, `helm template`, kubeconform
- [x] D1 Docs: `infra-contract.md`, `CLAUDE.md`, `dev-notes.md`, `REVIEW_LESSONS.md`, the specs that name the old keys
- [x] I1 infrastructure: the wiring recipe in the runbooks; `check-shared-copies.sh` copes with an app that uses the libraries
