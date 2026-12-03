package com.javanix.skill.tree.edge;

import com.javanix.skill.common.NotFoundException;
import com.javanix.skill.tree.common.RuleViolationException;
import com.javanix.skill.tree.edge.EdgeEntity;
import com.javanix.skill.tree.edge.EdgeKey;
import com.javanix.skill.tree.item.ItemEntity;
import java.util.ArrayDeque;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/** The deletion rules of design.md as one pure function over the user's whole tree, no Spring and no database. */
final class DeletionRules {

    private DeletionRules() {
    }

    /**
     * The ids that go when {@code ids} are deleted: a node with its transitive successors, a group with all its
     * descendants. Throws when the request is not allowed; nothing is changed either way.
     */
    static Set<UUID> plan(Collection<ItemEntity> items, Collection<EdgeEntity> edges, Collection<UUID> ids,
            boolean recursive) {
        var byId = items.stream().collect(Collectors.toMap(ItemEntity::getId, Function.identity()));
        var selected = new LinkedHashSet<>(ids);
        var chosen = selected.stream().map(id -> {
            var item = byId.get(id);
            if (item == null) {
                throw new NotFoundException();
            }
            return item;
        }).toList();
        if (chosen.stream().anyMatch(ItemEntity::isRoot)) {
            throw new RuleViolationException("root_not_deletable", "The root cannot be deleted.");
        }
        var children = items.stream().filter(i -> i.getParentId() != null)
                .collect(Collectors.groupingBy(ItemEntity::getParentId));
        var successors = edges.stream().collect(Collectors.groupingBy(EdgeEntity::getPredecessorId,
                Collectors.mapping(EdgeEntity::getSuccessorId, Collectors.toList())));

        var needRecursive = chosen.stream()
                .filter(i -> i.isGroup() ? children.containsKey(i.getId()) : successors.containsKey(i.getId()))
                .map(ItemEntity::getId).toList();
        if (!recursive && !needRecursive.isEmpty()) {
            throw new RuleViolationException("recursive_required",
                    "The items have successors or content; delete them recursively.", needRecursive);
        }

        var doomed = new LinkedHashSet<UUID>();
        for (var item : chosen) {
            reach(item.getId(), item.isGroup() ? children : null, successors, doomed);
        }
        var blocking = outsideEdges(edges, doomed, chosen.stream().filter(i -> !i.isGroup()).map(ItemEntity::getId)
                .collect(Collectors.toSet()));
        if (!blocking.isEmpty()) {
            throw new OutsideEdgesException(blocking);
        }
        return doomed;
    }

    // a group's descendants through parent_id, a node's transitive successors through the edges
    private static void reach(UUID start, Map<UUID, List<ItemEntity>> children, Map<UUID, List<UUID>> successors,
            Set<UUID> found) {
        var queue = new ArrayDeque<>(List.of(start));
        while (!queue.isEmpty()) {
            var id = queue.poll();
            if (found.add(id)) {
                if (children != null) {
                    children.getOrDefault(id, List.of()).forEach(c -> queue.add(c.getId()));
                } else {
                    queue.addAll(successors.getOrDefault(id, List.of()));
                }
            }
        }
    }

    // an edge with one end in the doomed set and one outside; the chosen nodes' own incoming edges simply go
    private static List<EdgeKey> outsideEdges(Collection<EdgeEntity> edges, Set<UUID> doomed, Set<UUID> chosenNodes) {
        return edges.stream()
                .filter(e -> doomed.contains(e.getPredecessorId()) != doomed.contains(e.getSuccessorId()))
                .filter(e -> !chosenNodes.contains(e.getSuccessorId()))
                .map(e -> new EdgeKey(e.getPredecessorId(), e.getSuccessorId())).toList();
    }
}
