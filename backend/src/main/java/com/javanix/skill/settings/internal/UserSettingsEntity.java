package com.javanix.skill.settings.internal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.DynamicUpdate;

// only the changed columns are written, so two partial PATCHes (zone vs locale) cannot overwrite each other
@DynamicUpdate
@Entity
@Table(name = "user_settings")
public class UserSettingsEntity {

    @Id
    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(nullable = false)
    private String timezone;

    @Column(nullable = false)
    private String locale;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected UserSettingsEntity() {
    }

    public UserSettingsEntity(UUID userId, String timezone, String locale, Instant now) {
        this.userId = userId;
        this.timezone = timezone;
        this.locale = locale;
        this.createdAt = now;
        this.updatedAt = now;
    }

    /** Null arguments leave the field as it is. */
    public void apply(String timezone, String locale, Instant now) {
        if (timezone != null) {
            this.timezone = timezone;
        }
        if (locale != null) {
            this.locale = locale;
        }
        this.updatedAt = now;
    }

    public UUID getUserId() {
        return userId;
    }

    public String getTimezone() {
        return timezone;
    }

    public String getLocale() {
        return locale;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
