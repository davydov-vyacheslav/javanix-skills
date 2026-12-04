package com.javanix.skill.testkit;

import com.javanix.skill.identity.internal.persistence.CredentialRepository;
import com.javanix.skill.identity.internal.persistence.UserRepository;
import com.javanix.skill.settings.internal.UserSettingsRepository;
import com.javanix.skill.tree.edge.TreeService;
import com.javanix.skill.tree.item.ItemRepository;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.session.SessionRepository;

/**
 * The app's own test fixtures. The identity provider stub, the request DSL and Postgres come from the shared test kit
 * ({@code @PortalIntegrationTest} imports them).
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestInfra {

    @Bean
    TestUsers testUsers(SessionRepository<?> sessions, UserRepository users,
            CredentialRepository credentials, UserSettingsRepository settings,
            ApplicationEventPublisher events, ItemRepository items, TreeService tree) {
        return new TestUsers(sessions, users, credentials, settings, events, items, tree);
    }
}
