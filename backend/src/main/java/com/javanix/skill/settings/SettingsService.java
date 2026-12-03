package com.javanix.skill.settings;

import com.javanix.skill.settings.internal.UserSettingsRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The module's published service. Other modules take the user's calendar from here, never from the table; reading and
 * changing the settings themselves is the module's own API ({@code internal.UserSettingsService}).
 */
@Service
public class SettingsService {

    private final UserSettingsRepository settings;
    private final Clock clock;

    SettingsService(UserSettingsRepository settings, Clock clock) {
        this.settings = settings;
        this.clock = clock;
    }

    /** Calendar dates are in the user's own zone: today is the date there. */
    @Transactional(readOnly = true)
    public LocalDate today(UUID userId) {
        var row = settings.findById(userId)
                .orElseThrow(() -> new IllegalStateException("User has no settings record: " + userId));
        return LocalDate.now(clock.withZone(ZoneId.of(row.getTimezone())));
    }
}
