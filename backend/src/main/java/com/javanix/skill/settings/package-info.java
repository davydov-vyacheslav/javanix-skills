/**
 * Module "settings": the user's single settings record (IANA timezone, UI locale) and its API. The record is
 * created with defaults (UTC, and the locale chosen at sign-up from the event) when the user is, by a synchronous
 * listener on {@code identity.UserCreatedEvent}. {@code SettingsService} and {@code UserSettingsView} (locale and
 * zone for other modules) are still internal: they move into this package with the first consumer, the tree module.
 */
@ApplicationModule(displayName = "Settings", allowedDependencies = {"identity", "common", "api"})
package com.javanix.skill.settings;

import org.springframework.modulith.ApplicationModule;
