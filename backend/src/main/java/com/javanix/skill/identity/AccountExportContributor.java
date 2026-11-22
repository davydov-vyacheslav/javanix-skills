package com.javanix.skill.identity;

import com.javanix.skill.api.model.Me;
import com.javanix.skill.api.model.UserSettings;
import java.util.Optional;
import java.util.UUID;

/**
 * Implemented by modules to add their section to {@code GET /me/export}: identity the profile, settings the
 * settings record, later the tree. Each method receives the id of the caller and returns only that user's data;
 * session data is never exported.
 */
public interface AccountExportContributor {

    /** The profile; exactly one contributor (identity) provides it. */
    default Optional<Me> user(UUID userId) {
        return Optional.empty();
    }

    /** The user's settings record; exactly one contributor (the settings module) provides it. */
    default Optional<UserSettings> settings(UUID userId) {
        return Optional.empty();
    }
}
