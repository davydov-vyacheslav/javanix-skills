package com.javanix.skill.common;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * What one user may store (properties {@code skills.limits.*}). The service is public and sign-up is open, so every
 * collection has a bound; beyond it the answer is 422 {@code limit_reached}. The bounds also keep the whole-tree read and
 * the account export small enough for the heap. Items count groups and nodes, the root included. The bound of a request
 * body is the library's ({@code portal.limits.max-body-bytes}).
 */
@ConfigurationProperties("skills.limits")
public record Limits(
        @DefaultValue("1000") int maxItems,
        @DefaultValue("3000") int maxEdges) {
}
