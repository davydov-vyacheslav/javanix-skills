package com.javanix.skill.identity;

import com.javanix.skill.identity.internal.exception.NotAuthenticatedException;
import com.javanix.skill.identity.internal.persistence.UserEntity;
import com.javanix.skill.identity.internal.persistence.UserRepository;
import com.javanix.skill.identity.security.UserPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** The only way for other modules to learn who is calling, resolved from the security context on every call. */
@Component
public class CurrentUserProvider {

    private final UserRepository users;

    CurrentUserProvider(UserRepository users) {
        this.users = users;
    }

    /** @throws NotAuthenticatedException when the request carries no authenticated, existing, enabled user */
    public CurrentUser current() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof UserPrincipal principal)) {
            throw new NotAuthenticatedException();
        }
        // One PK lookup per call: a missing row means the user was deleted while the session lived on, and disabling
        // an account must end its live sessions, not only block new logins.
        if (users.findById(principal.id()).map(UserEntity::isDisabled).orElse(true)) {
            throw new NotAuthenticatedException();
        }
        return new CurrentUser(principal.id());
    }
}
