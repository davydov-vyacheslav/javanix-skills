package com.javanix.skill.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.javanix.skill.identity.internal.AccountService;
import com.javanix.skill.identity.internal.ExternalProfile;
import com.javanix.skill.identity.internal.exception.AccountDisabledException;
import com.javanix.skill.identity.internal.persistence.CredentialRepository;
import com.javanix.skill.settings.internal.UserSettingsRepository;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.skill.testkit.TestUsers;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;

@IntegrationTest
class AccountServiceTests {

    private static final AtomicLong IDS = new AtomicLong(System.nanoTime());

    @Autowired AccountService accounts;
    @Autowired CredentialRepository credentials;
    @Autowired TestUsers users;
    @Autowired UserSettingsRepository settings;
    @Autowired JdbcTemplate jdbc;

    @Test
    void databaseRejectsACredentialTypeOtherThanOidc() {
        var userId = users.createWithoutDefaults().id();

        // raw SQL on purpose: the entity always writes the oidc type, this asserts the schema CHECK
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO credentials (id, user_id, type, external_id, created_at, updated_at) VALUES (?, ?, 'other', 'x', now(), now())",
                UUID.randomUUID(), userId)).isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void firstLoginCreatesUserAndCredential() {
        var ext = newExternalId();
        var userId = login(profile(ext, "alice", "Alice", "http://a/1.png"));

        assertThat(credentials.findByUserId(userId)).singleElement()
                .satisfies(c -> assertThat(c.getType() + "|" + c.getExternalId()).isEqualTo("oidc|" + ext));
    }

    @Test
    void firstLoginCreatesTheSettingsRecordAndASecondLoginAddsNone() {
        var ext = newExternalId();
        var userId = login(profile(ext, "dora", "Dora", null));
        login(profile(ext, "dora", "Dora", null));

        // the user id is the primary key, so a second login could only add a row by failing
        assertThat(settings.findById(userId)).get().satisfies(row -> assertThat(row.getTimezone()).isEqualTo("UTC"));
    }

    @Test
    void renamedLoginKeepsUserAndRefreshesMetadata() {
        var ext = newExternalId();
        var userId = login(profile(ext, "old-name", "Old", "http://a/1.png"));
        users.backdateLastUsed(userId);
        var before = lastUsed(userId);

        assertThat(login(profile(ext, "new-name", "New", "http://a/2.png"))).isEqualTo(userId);

        assertThat(credentials.findByUserId(userId)).singleElement().satisfies(c ->
                assertThat(c.login() + "|" + c.name() + "|" + c.avatarUrl()).isEqualTo("new-name|New|http://a/2.png"));
        assertThat(lastUsed(userId)).isAfter(before);
    }

    @Test
    void concurrentFirstLoginsOfOneSubCreateOneUser() {
        var ext = newExternalId();
        var pool = Executors.newFixedThreadPool(8);
        try {
            var ids = IntStream.range(0, 8)
                    .mapToObj(i -> pool.submit(() -> login(profile(ext, "racer", "Racer", null))))
                    .toList().stream().map(f -> {
                        try {
                            return f.get();
                        } catch (Exception e) {
                            throw new AssertionError(e);
                        }
                    }).toList();

            assertThat(ids).containsOnly(ids.getFirst());
            assertThat(credentials.findByTypeAndExternalId("oidc", ext)).isPresent();
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void disabledUserIsRefused() {
        var ext = newExternalId();
        var userId = login(profile(ext, "bob", null, null));
        users.setDisabled(userId, true);

        assertThatThrownBy(() -> login(profile(ext, "bob", null, null)))
                .isInstanceOf(AccountDisabledException.class);
    }

    @Test
    void displayNameIsTheIdpNameElseTheLogin() {
        var named = login(profile(newExternalId(), "octo", "Octo Cat", null));
        var unnamed = login(profile(newExternalId(), "ghost", null, null));

        assertThat(accounts.profile(named).displayName()).isEqualTo("Octo Cat");
        assertThat(accounts.profile(unnamed).displayName()).isEqualTo("ghost");
    }

    @Test
    void firstLoginFixesTheLocaleFromTheSignUpLocaleAndLaterLoginsDoNotChangeIt() {
        var ext = newExternalId();
        var userId = accounts.loginOrCreate(profile(ext, "ivan", null, null), "ru");
        accounts.loginOrCreate(profile(ext, "ivan", null, null), "uk");

        assertThat(storedLocale(userId)).isEqualTo("ru");
    }

    private String storedLocale(UUID userId) {
        return settings.findById(userId).orElseThrow().getLocale();
    }

    private UUID login(ExternalProfile profile) {
        return accounts.loginOrCreate(profile, "en");
    }

    private static String newExternalId() {
        return Long.toString(IDS.incrementAndGet());
    }

    private static ExternalProfile profile(String ext, String login, String name, String avatar) {
        return new ExternalProfile(ext, login, name, avatar);
    }

    private Instant lastUsed(UUID userId) {
        return credentials.findByUserId(userId).getFirst().getLastUsedAt();
    }
}
