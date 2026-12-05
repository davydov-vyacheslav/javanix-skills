# Review lessons

The owner's review remarks as rules; read before writing code. Every remark becomes a rule here or an ArchUnit rule in `backend/src/test/java/com/javanix/skill/ArchitectureTests.java`. A rule that needs an exception is discussed, not worked around (frozen baselines in `archunit_store` only shrink).

Machine-checked in `ArchitectureTests` (the rules are the portal's shared ones, `PortalArchitectureRules` of `com.javanix.portal:testkit`; this app only says which packages they apply to): no native queries or hand-written JDBC in main code (prefer entities, derived queries, JPQL, `@Lock`, `@Modifying`; tests too, except to assert a schema constraint), no interface with a single implementation, module root classes must be used by another module, `common` does not depend on feature modules, time comes from a `Clock`, constructor injection only, no standard streams.
