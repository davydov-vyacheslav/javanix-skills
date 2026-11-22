/**
 * Module "identity": users, credentials, the authenticated-user contract. Published API is
 * this package ({@link com.javanix.skill.identity.CurrentUser}, {@link com.javanix.skill.identity.CurrentUserProvider},
 * the {@link com.javanix.skill.identity.UserCreatedEvent} and the {@link com.javanix.skill.identity.AccountExportContributor}
 * that other modules listen to or implement); an unauthenticated call to the provider throws
 * {@code internal.exception.NotAuthenticatedException}, which identity maps to a 401 problem;
 * entities, repositories and security wiring live in sub-packages and are internal.
 */
@ApplicationModule(displayName = "Identity", allowedDependencies = {"common", "api"})
package com.javanix.skill.identity;

import org.springframework.modulith.ApplicationModule;
