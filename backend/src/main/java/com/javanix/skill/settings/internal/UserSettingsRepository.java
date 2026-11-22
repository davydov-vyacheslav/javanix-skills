package com.javanix.skill.settings.internal;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

/** Keyed by the user's own id: no finder can return another user's row without that id. */
public interface UserSettingsRepository extends JpaRepository<UserSettingsEntity, UUID> {
}
