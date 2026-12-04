package com.javanix.skill.common;

import java.time.Instant;
import java.time.OffsetDateTime;

/**
 * Kept only because {@code settings.internal.web.SettingsMapper} still imports this class and was left untouched while it is
 * under edit: it delegates to the shared library. When that mapper imports {@code com.javanix.portal.web.ApiMapping},
 * delete this class.
 */
public final class ApiMapping {

    private ApiMapping() {
    }

    public static OffsetDateTime utc(Instant instant) {
        return com.javanix.portal.web.ApiMapping.utc(instant);
    }
}
