package com.javanix.skill.common;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;

/** The one place a problem+json body is assembled: RFC 9457 with a stable {@code code} and a static detail. */
public final class Problems {

    private Problems() {}

    public static ProblemDetail of(HttpStatus status, String code, String detail) {
        var problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(status.getReasonPhrase());
        problem.setProperty("code", code);
        return problem;
    }
}
