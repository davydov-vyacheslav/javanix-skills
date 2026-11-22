package com.javanix.skill.identity.internal.web;

import com.javanix.skill.api.model.Me;
import com.javanix.skill.identity.AccountExportContributor;
import com.javanix.skill.identity.internal.AccountService;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** The profile block of {@code GET /me/export}. */
@Component
class ProfileExport implements AccountExportContributor {

    private final AccountService accounts;
    private final IdentityMapper mapper;

    ProfileExport(AccountService accounts, IdentityMapper mapper) {
        this.accounts = accounts;
        this.mapper = mapper;
    }

    @Override
    public Optional<Me> user(UUID userId) {
        return Optional.of(mapper.toMe(userId, accounts.profile(userId)));
    }
}
