package com.javanix.skill.tree.edge;

import com.javanix.portal.web.LimitReachedException;
import com.javanix.portal.web.NotFoundException;
import com.javanix.skill.common.Limits;
import com.javanix.skill.settings.SettingsService;
import com.javanix.skill.tree.common.RuleViolationException;
import com.javanix.skill.tree.item.CreateResult;
import com.javanix.skill.tree.item.ItemEntity;
import com.javanix.skill.tree.item.ItemRepository;
import com.javanix.skill.tree.item.ItemService;
import com.javanix.skill.tree.item.ItemView;
import com.javanix.skill.tree.item.Status;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Everything that touches edges: the tree read, node creation with its edges, edge creation and removal, status
 * changes (starting needs every predecessor node done, archiving needs no successors, reopening a terminal node needs
 * no started successor; the chain and the dates are the entity's rules) and deletion (rules in {@link DeletionRules}). Depends on {@code tree.item}, never the other way
 * round.
 */
@Service
public class TreeService {

    /** {@code created} is false when the edge already existed (HTTP 200). */
    public record Created(EdgeEntity edge, boolean created) {
    }

    private final ItemService items;
    private final ItemRepository itemRepository;
    private final EdgeRepository edges;
    private final SettingsService settings;
    private final Limits limits;

    TreeService(ItemService items, ItemRepository itemRepository, EdgeRepository edges, SettingsService settings,
            Limits limits) {
        this.items = items;
        this.itemRepository = itemRepository;
        this.edges = edges;
        this.settings = settings;
        this.limits = limits;
    }

    // called under the tree lock, so the count cannot move between the check and the insert
    private void requireRoomForEdges(UUID userId, int toAdd) {
        if (edges.countByUserId(userId) + toAdd > limits.maxEdges()) {
            throw new LimitReachedException();
        }
    }

    @Transactional(readOnly = true)
    public TreeView tree(UUID userId) {
        return new TreeView(items.views(userId), edges.findByUserId(userId));
    }

    /** Without predecessors the node gets the entry edge from its parent group, else an edge from each of them. */
    @Transactional
    public CreateResult createNode(UUID userId, UUID id, UUID parentId, String title, LocalDate deadline,
            String details, List<UUID> predecessorIds) {
        // the repeat check comes first: a retry must not fail because a predecessor vanished since; a 404 on a
        // predecessor rolls the node back with the transaction
        var result = items.createNode(userId, id, parentId, title, deadline, details);
        if (result.created()) {
            var predecessors = predecessorIds.stream().distinct().map(p -> items.node(userId, p)).toList();
            var node = items.node(userId, id);
            predecessors.forEach(p -> EdgeRules.checkEdge(p, node));
            var from = predecessors.isEmpty() ? List.of(parentId) : predecessors.stream().map(ItemEntity::getId).toList();
            requireRoomForEdges(userId, from.size());
            from.forEach(p -> edges.save(new EdgeEntity(userId, p, id)));
        }
        return result;
    }

    @Transactional
    public Created createEdge(UUID userId, UUID predecessorId, UUID successorId) {
        items.lockTree(userId);
        var predecessor = items.item(userId, predecessorId);
        var successor = items.node(userId, successorId);
        var existing = edges.findByUserIdAndPredecessorIdAndSuccessorId(userId, predecessorId, successorId);
        if (existing.isPresent()) {
            return new Created(existing.get(), false);
        }
        EdgeRules.checkEdge(predecessor, successor);
        if (EdgeRules.reaches(edges.findByUserId(userId), successorId, predecessorId)) {
            throw new RuleViolationException("would_create_cycle", "The edge would close a cycle.");
        }
        requireRoomForEdges(userId, 1);
        return new Created(edges.save(new EdgeEntity(userId, predecessorId, successorId)), true);
    }

    /**
     * Removes any edge, whatever the statuses of its ends. A node left without an incoming edge becomes an entry node
     * again (the entry edge from its parent group is stored); only the entry edge itself, when it is the last way in,
     * stays, since removing it would just put it back.
     */
    @Transactional
    public void deleteEdge(UUID userId, UUID predecessorId, UUID successorId) {
        items.lockTree(userId);
        var edge = edges.findByUserIdAndPredecessorIdAndSuccessorId(userId, predecessorId, successorId)
                .orElseThrow(NotFoundException::new);
        var successor = items.node(userId, successorId);
        if (edges.countByUserIdAndSuccessorId(userId, successorId) < 2) {
            if (predecessorId.equals(successor.getParentId())) {
                throw new RuleViolationException("last_incoming_edge", "The entry edge of a node cannot be removed.");
            }
            edges.save(new EdgeEntity(userId, successor.getParentId(), successorId));
        }
        edges.delete(edge);
    }

    @Transactional
    public ItemView transition(UUID userId, UUID id, Status to, LocalDate date) {
        items.lockTree(userId);
        var node = items.node(userId, id);
        node.requireTransition(to);
        if (node.isTerminal()) {
            var started = edges.successors(userId, id).stream().filter(s -> s.getStatus() != Status.NOT_STARTED)
                    .map(ItemEntity::getId).toList();
            if (!started.isEmpty()) {
                throw new RuleViolationException("reopen_blocked_by_successors", "A successor has been started.",
                        started);
            }
        } else if (to == Status.ACTIVE) {
            var unfinished = edges.predecessors(userId, id).stream()
                    .filter(p -> !p.isGroup() && p.getStatus() != Status.DONE).map(ItemEntity::getId).toList();
            if (!unfinished.isEmpty()) {
                throw new RuleViolationException("predecessors_not_done", "A predecessor is not done.", unfinished);
            }
        } else if (to == Status.ARCHIVED) {
            var successors = edges.successors(userId, id).stream().map(ItemEntity::getId).toList();
            if (!successors.isEmpty()) {
                throw new RuleViolationException("has_successors", "The node has successors.", successors);
            }
        }
        node.moveTo(to, date, settings.today(userId));
        return items.view(userId, itemRepository.saveAndFlush(node));
    }

    /** Deletes items as a whole or not at all. */
    @Transactional
    public void delete(UUID userId, Collection<UUID> ids, boolean recursive) {
        items.lockTree(userId);
        var doomed = DeletionRules.plan(itemRepository.findByUserIdOrderByCreatedAtAscIdAsc(userId),
                edges.findByUserId(userId), ids, recursive);
        itemRepository.deleteByUserIdAndIdIn(userId, doomed);
    }
}
