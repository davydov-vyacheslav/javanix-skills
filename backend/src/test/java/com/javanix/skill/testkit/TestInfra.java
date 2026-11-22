package com.javanix.skill.testkit;

import com.javanix.skill.identity.internal.persistence.CredentialRepository;
import com.javanix.skill.identity.internal.persistence.UserRepository;
import com.javanix.skill.settings.internal.UserSettingsRepository;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.session.SessionRepository;
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.springframework.test.web.servlet.MockMvc;

@TestConfiguration(proxyBeanMethods = false)
public class TestInfra {

    @Bean(destroyMethod = "stop")
    GithubStub githubStub() {
        return new GithubStub();
    }

    @Bean
    DynamicPropertyRegistrar githubEndpoints(GithubStub github) {
        return registry -> {
            var provider = "spring.security.oauth2.client.provider.github.";
            registry.add(provider + "authorization-uri", () -> github.baseUrl() + "/login/oauth/authorize");
            registry.add(provider + "token-uri", () -> github.baseUrl() + "/login/oauth/access_token");
            registry.add(provider + "user-info-uri", () -> github.baseUrl() + "/user");
        };
    }

    @Bean
    TestUsers testUsers(SessionRepository<?> sessions, UserRepository users,
            CredentialRepository credentials, UserSettingsRepository settings,
            ApplicationEventPublisher events) {
        return new TestUsers(sessions, users, credentials, settings, events);
    }

    @Bean
    Api api(MockMvc mvc) {
        return new Api(mvc);
    }
}
