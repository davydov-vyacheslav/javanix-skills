package com.javanix.skill.tree.common;

import java.util.List;
import java.util.UUID;

/** A tree rule or a conflict rejected the request; maps to 409 with the stable {@code code}. */
public class RuleViolationException extends RuntimeException {

    private final String code;
    private final List<UUID> itemIds;

    public RuleViolationException(String code, String detail) {
        this(code, detail, List.of());
    }

    /** {@code itemIds} are the items the problem is about (the unfinished predecessors, the successors). */
    public RuleViolationException(String code, String detail, List<UUID> itemIds) {
        super(detail);
        this.code = code;
        this.itemIds = itemIds;
    }

    public String code() {
        return code;
    }

    public List<UUID> itemIds() {
        return itemIds;
    }
}
