package com.javanix.skill.settings.internal.web;

import com.javanix.skill.api.model.UserSettings;
import com.javanix.skill.identity.AccountExportContributor;
import com.javanix.skill.settings.internal.UserSettingsService;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** The settings block of {@code GET /me/export}. */
@Component
class SettingsExport implements AccountExportContributor {

    private final UserSettingsService settings;
    private final SettingsMapper mapper;

    SettingsExport(UserSettingsService settings, SettingsMapper mapper) {
        this.settings = settings;
        this.mapper = mapper;
    }

    @Override
    public Optional<UserSettings> settings(UUID userId) {
        return Optional.of(mapper.toSettings(settings.get(userId)));
    }
}
