/**
 * Module "identity": users, credentials, the authenticated-user contract. Published API is
 * this package ({@link com.javanix.skill.identity.CurrentUser}, {@link com.javanix.skill.identity.CurrentUserProvider},
 * the {@link com.javanix.skill.identity.UserCreatedEvent} and the {@link com.javanix.skill.identity.AccountExportContributor}
 * that other modules listen to or implement); an unauthenticated call to the provider throws
 * {@code com.javanix.portal.identity.NotAuthenticatedException} (shared library), which the library maps to a 401 problem;
 * the sign-in itself (OIDC login, session, headers) is the library's, the account behind it is {@code internal.AccountService};
 * entities, repositories and security wiring live in sub-packages and are internal.
 */
@ApplicationModule(displayName = "Identity", allowedDependencies = {"common", "api"})
package com.javanix.skill.identity;

import org.springframework.modulith.ApplicationModule;
