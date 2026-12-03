package com.javanix.skill.settings.internal;

import com.javanix.skill.api.model.UiLocale;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;

/** A user's settings as the settings service returns them; the JPA entity stays internal. */
public record UserSettingsView(UUID userId, String timezone, UiLocale locale, Instant createdAt, Instant updatedAt) {

    public ZoneId zone() {
        return ZoneId.of(timezone);
    }
}
