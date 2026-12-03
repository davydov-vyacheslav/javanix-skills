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
import org.springframework.test.context.DynamicPropertyRegistrar;
import org.springframework.test.web.servlet.MockMvc;

@TestConfiguration(proxyBeanMethods = false)
public class TestInfra {

    @Bean(destroyMethod = "stop")
    OidcStub oidcStub() {
        return new OidcStub();
    }

    @Bean
    DynamicPropertyRegistrar idpProperties(OidcStub idp) {
        return registry -> {
            registry.add("skills.auth.idp.issuer", idp::issuer);
            registry.add("skills.auth.idp.client-id", () -> OidcStub.CLIENT_ID);
            registry.add("skills.auth.idp.client-secret", () -> OidcStub.CLIENT_SECRET);
        };
    }

    @Bean
    TestUsers testUsers(SessionRepository<?> sessions, UserRepository users,
            CredentialRepository credentials, UserSettingsRepository settings,
            ApplicationEventPublisher events, ItemRepository items, TreeService tree) {
        return new TestUsers(sessions, users, credentials, settings, events, items, tree);
    }

    @Bean
    Api api(MockMvc mvc) {
        return new Api(mvc);
    }
}
