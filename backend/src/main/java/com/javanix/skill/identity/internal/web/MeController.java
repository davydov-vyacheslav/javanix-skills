package com.javanix.skill.identity.internal.web;

import com.javanix.skill.api.MeApi;
import com.javanix.skill.api.model.AccountExport;
import com.javanix.skill.api.model.Me;
import com.javanix.skill.identity.AccountExportContributor;
import com.javanix.skill.identity.CurrentUserProvider;
import com.javanix.skill.identity.internal.AccountService;
import jakarta.servlet.http.HttpSession;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.BiFunction;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
class MeController implements MeApi {

    private final CurrentUserProvider currentUser;
    private final AccountService accounts;
    private final IdentityMapper mapper;
    private final List<AccountExportContributor> contributors;
    // Spring's injectable proxy for the current request's session
    private final HttpSession session;
    private final Clock clock;

    MeController(CurrentUserProvider currentUser, AccountService accounts, IdentityMapper mapper,
            List<AccountExportContributor> contributors, HttpSession session, Clock clock) {
        this.currentUser = currentUser;
        this.accounts = accounts;
        this.mapper = mapper;
        this.contributors = contributors;
        this.session = session;
        this.clock = clock;
    }

    @Override
    public ResponseEntity<Me> getMe() {
        var id = currentUser.current().id();
        return ResponseEntity.ok(mapper.toMe(id, accounts.profile(id)));
    }

    @Override
    public ResponseEntity<Void> deleteMe() {
        accounts.delete(currentUser.current().id());
        session.invalidate();
        return ResponseEntity.noContent().build();
    }

    @Override
    public ResponseEntity<AccountExport> exportMe() {
        var id = currentUser.current().id();
        var exportedAt = OffsetDateTime.now(clock.withZone(ZoneOffset.UTC));
        var export = new AccountExport(exportedAt, section(id, AccountExportContributor::user, "profile"),
                section(id, AccountExportContributor::settings, "settings"));
        contributors.stream().flatMap(c -> c.tree(id).stream()).findFirst().ifPresent(export::setTree);
        var disposition = ContentDisposition.attachment()
                .filename("skill-export-" + exportedAt.toLocalDate() + ".json").build();
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString()).body(export);
    }

    private <T> T section(UUID id, BiFunction<AccountExportContributor, UUID, Optional<T>> section, String name) {
        return contributors.stream().flatMap(c -> section.apply(c, id).stream()).findFirst()
                .orElseThrow(() -> new IllegalStateException("no " + name + " contributor"));
    }
}
