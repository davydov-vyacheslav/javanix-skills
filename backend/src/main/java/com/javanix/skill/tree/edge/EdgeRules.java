package com.javanix.skill.tree.edge;

import com.javanix.skill.common.InvalidRequestException;
import com.javanix.skill.common.Violation;
import com.javanix.skill.tree.common.RuleViolationException;
import com.javanix.skill.tree.item.ItemEntity;
import com.javanix.skill.tree.item.Status;
import java.util.ArrayDeque;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;

/** The edge invariant of CLAUDE.md as plain functions, no Spring and no database. */
final class EdgeRules {

    private EdgeRules() {
    }

    /**
     * For {@code predecessor -> successor}: a group may only be the node's own parent (the entry edge); an archived
     * node has no successors; an unfinished node cannot precede a node that is active, done or archived.
     */
    static void checkEdge(ItemEntity predecessor, ItemEntity successor) {
        if (predecessor.isGroup() && !predecessor.getId().equals(successor.getParentId())) {
            throw new InvalidRequestException(
                    List.of(new Violation("predecessorId", "A group can only precede the nodes directly under it.")));
        }
        if (predecessor.getStatus() == Status.ARCHIVED) {
            throw violation("An archived node has no successors.");
        }
        var started = successor.getStatus() != Status.NOT_STARTED;
        if (started && !predecessor.isGroup() && predecessor.getStatus() != Status.DONE) {
            throw violation("A started node needs its predecessors done.");
        }
    }

    /** Edges between two closed nodes are history. */
    static void checkRemovable(ItemEntity predecessor, ItemEntity successor) {
        if (isClosed(predecessor) && isClosed(successor)) {
            throw violation("An edge between closed nodes is history.");
        }
    }

    /** True when {@code to} is reachable from {@code from} along the edges (a node reaches itself). */
    static boolean reaches(Collection<EdgeEntity> edges, UUID from, UUID to) {
        var seen = new HashSet<UUID>();
        var queue = new ArrayDeque<UUID>(List.of(from));
        while (!queue.isEmpty()) {
            var current = queue.poll();
            if (current.equals(to)) {
                return true;
            }
            if (seen.add(current)) {
                edges.stream().filter(e -> e.getPredecessorId().equals(current))
                        .forEach(e -> queue.add(e.getSuccessorId()));
            }
        }
        return false;
    }

    private static boolean isClosed(ItemEntity item) {
        return item.getStatus() == Status.DONE || item.getStatus() == Status.ARCHIVED;
    }

    private static RuleViolationException violation(String detail) {
        return new RuleViolationException("edge_violates_invariant", detail);
    }
}
