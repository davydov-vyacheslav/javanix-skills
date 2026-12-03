package com.javanix.skill.tree.web;

import com.javanix.skill.common.Problems;
import com.javanix.skill.tree.common.RuleViolationException;
import com.javanix.skill.tree.edge.OutsideEdgesException;
import java.util.Map;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Tree rule violations as 409 problems; the details are static texts of the rules. */
@RestControllerAdvice
@Order(Ordered.HIGHEST_PRECEDENCE)
class TreeProblemAdvice {

    @ExceptionHandler(RuleViolationException.class)
    ProblemDetail violation(RuleViolationException ex) {
        var problem = Problems.of(HttpStatus.CONFLICT, ex.code(), ex.getMessage());
        if (!ex.itemIds().isEmpty()) {
            problem.setProperty("itemIds", ex.itemIds());
        }
        return problem;
    }

    @ExceptionHandler(OutsideEdgesException.class)
    ProblemDetail outsideEdges(OutsideEdgesException ex) {
        var problem = Problems.of(HttpStatus.CONFLICT, ex.code(), ex.getMessage());
        problem.setProperty("edges", ex.edges().stream()
                .map(e -> Map.of("predecessorId", e.predecessorId(), "successorId", e.successorId())).toList());
        return problem;
    }

    /** Another request changed the item between our read and write. */
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    ProblemDetail staleVersion() {
        return Problems.of(HttpStatus.CONFLICT, "version_conflict", "The item was changed by someone else.");
    }

    /**
     * Two creates with the same new id raced past the existence check; the loser hits the primary key. Answered as a
     * conflict rather than replayed as an idempotent 200: the winner's request is the one that created it.
     */
    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail integrity(DataIntegrityViolationException ex) {
        if (ex.getCause() instanceof ConstraintViolationException c && "tree_item_pkey".equals(c.getConstraintName())) {
            return Problems.of(HttpStatus.CONFLICT, "id_conflict", "The id is already taken.");
        }
        throw ex;
    }
}
