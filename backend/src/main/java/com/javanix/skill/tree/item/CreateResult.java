package com.javanix.skill.tree.item;

/** {@code created} is false for an idempotent repeat of a create (HTTP 200 instead of 201). */
public record CreateResult(ItemView item, boolean created) {
}
