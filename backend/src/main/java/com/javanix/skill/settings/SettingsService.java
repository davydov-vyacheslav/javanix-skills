package com.javanix.skill.settings;

import com.javanix.skill.api.model.UiLocale;
import com.javanix.skill.common.InvalidRequestException;
import com.javanix.skill.common.Violation;
import com.javanix.skill.settings.internal.UserSettingsEntity;
import com.javanix.skill.settings.internal.UserSettingsView;
import com.javanix.skill.settings.internal.UserSettingsRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The module's published service: reads and partially updates a user's settings record (created with the user, see
 * {@code UserSettingsListener}). Other modules take the locale and the zone from here, never from the table.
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
        return LocalDate.now(clock.withZone(get(userId).zone()));
    }

    @Transactional(readOnly = true)
    public UserSettingsView get(UUID userId) {
        return view(load(userId));
    }

    /** Nothing is written when validation fails. */
    @Transactional
    public UserSettingsView update(UUID userId, String timezone, UiLocale locale) {
        if (timezone == null && locale == null) {
            throw invalid("body", "At least one property is required.");
        }
        // getAvailableZoneIds is the IANA list; ZoneId.of alone would also accept offsets such as "+02:00".
        if (timezone != null && !ZoneId.getAvailableZoneIds().contains(timezone)) {
            throw invalid("timezone", "Unknown IANA time zone.");
        }
        var row = load(userId);
        row.apply(timezone, locale == null ? null : locale.getValue(), clock.instant());
        settings.saveAndFlush(row);
        return view(row);
    }

    private UserSettingsEntity load(UUID userId) {
        return settings.findById(userId)
                .orElseThrow(() -> new IllegalStateException("User has no settings record: " + userId));
    }

    private static UserSettingsView view(UserSettingsEntity row) {
        return new UserSettingsView(row.getUserId(), row.getTimezone(), UiLocale.fromValue(row.getLocale()),
                row.getCreatedAt(), row.getUpdatedAt());
    }

    private static InvalidRequestException invalid(String field, String message) {
        return new InvalidRequestException(List.of(new Violation(field, message)));
    }
}
