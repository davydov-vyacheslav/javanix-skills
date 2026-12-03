package com.javanix.skill.identity.security;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

class ManagementPortGuardTests {

    private final ApplicationContextRunner runner = new ApplicationContextRunner()
            .withBean(ManagementPortGuard.class).withPropertyValues("server.port=8080");

    @Test
    void theSamePortFailsStartup() {
        runner.withPropertyValues("management.server.port=8080").run(context -> assertThat(context).getFailure()
                .hasRootCauseInstanceOf(IllegalStateException.class)
                .rootCause().hasMessageContaining("management.server.port must differ"));
    }

    @Test
    void anUnsetPortFailsStartupWhenRunningTheImage() {
        runner.withPropertyValues("spring.aot.enabled=true").run(context -> assertThat(context).getFailure()
                .rootCause().hasMessageContaining("must be set"));
        runner.withPropertyValues("spring.aot.enabled=true", "management.server.port=8081")
                .run(context -> assertThat(context).hasNotFailed());
    }

    @Test
    void aSeparateOrUnsetPortStarts() {
        runner.withPropertyValues("management.server.port=8081").run(context -> assertThat(context).hasNotFailed());
        runner.run(context -> assertThat(context).hasNotFailed());
    }
}
