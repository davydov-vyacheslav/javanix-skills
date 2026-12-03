package com.javanix.skill.tree.edge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.javanix.skill.common.NotFoundException;
import com.javanix.skill.tree.common.RuleViolationException;
import com.javanix.skill.tree.edge.EdgeEntity;
import com.javanix.skill.tree.edge.EdgeKey;
import com.javanix.skill.tree.item.ItemEntity;
import com.javanix.skill.tree.item.Status;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Tree used below: root > sport > (aikido > a1 -> a2 -> a3), (running > r1), and "free" directly under sport. */
class DeletionRulesTests {

    private final UUID user = UUID.randomUUID();
    private final Instant now = Instant.now();
    private final List<ItemEntity> items = new ArrayList<>();
    private final List<EdgeEntity> edges = new ArrayList<>();

    private final ItemEntity root = add(ItemEntity.root(UUID.randomUUID(), user, "Root", now));
    private final ItemEntity sport = add(ItemEntity.group(UUID.randomUUID(), user, root, "Sport", "red", now));
    private final ItemEntity aikido = add(ItemEntity.group(UUID.randomUUID(), user, sport, "Aikido", null, now));
    private final ItemEntity running = add(ItemEntity.group(UUID.randomUUID(), user, sport, "Running", null, now));
    private final ItemEntity a1 = node(aikido);
    private final ItemEntity a2 = node(aikido, a1);
    private final ItemEntity a3 = node(aikido, a2);
    private final ItemEntity r1 = node(running);

    private <T extends ItemEntity> T add(T item) {
        items.add(item);
        return item;
    }

    /** A node with an entry edge, or with edges from the given predecessors instead. */
    private ItemEntity node(ItemEntity parent, ItemEntity... predecessors) {
        var node = add(ItemEntity.node(UUID.randomUUID(), user, parent, "n", null, null, now));
        if (predecessors.length == 0) {
            edges.add(new EdgeEntity(user, parent.getId(), node.getId()));
        }
        for (var p : predecessors) {
            edges.add(new EdgeEntity(user, p.getId(), node.getId()));
        }
        return node;
    }

    private Set<UUID> plan(boolean recursive, ItemEntity... chosen) {
        return DeletionRules.plan(items, edges, List.of(chosen).stream().map(ItemEntity::getId).toList(), recursive);
    }

    private static UUID[] ids(ItemEntity... items) {
        return List.of(items).stream().map(ItemEntity::getId).toArray(UUID[]::new);
    }

    @Test
    void leafNodeGoesAlone() {
        assertThat(plan(false, a3)).containsExactly(a3.getId());
        assertThat(plan(false, r1)).containsExactly(r1.getId());
    }

    @Test
    void duplicateIdsAreOneId() {
        assertThat(plan(false, a3, a3)).containsExactly(a3.getId());
    }

    @Test
    void batchOfLeavesGoesTogether() {
        assertThat(plan(false, a3, r1)).containsExactlyInAnyOrder(a3.getId(), r1.getId());
    }

    @Test
    void nodeWithSuccessorsNeedsRecursive() {
        assertThatThrownBy(() -> plan(false, a1)).isInstanceOfSatisfying(RuleViolationException.class, e -> {
            assertThat(e.code()).isEqualTo("recursive_required");
            assertThat(e.itemIds()).containsExactly(a1.getId());
        });
    }

    @Test
    void recursiveTakesTheTransitiveSuccessorsAndTheEntryEdgeOfTheRootNodeIsFree() {
        assertThat(plan(true, a1)).containsExactlyInAnyOrder(ids(a1, a2, a3));
        assertThat(plan(true, a2)).containsExactlyInAnyOrder(ids(a2, a3));
    }

    @Test
    void successorWithAnEdgeFromOutsideBlocksTheSubtree() {
        var joined = node(running, r1, a2);

        assertThatThrownBy(() -> plan(true, a1)).isInstanceOfSatisfying(OutsideEdgesException.class, e -> {
            assertThat(e.code()).isEqualTo("subtree_has_outside_edges");
            assertThat(e.edges()).containsExactly(new EdgeKey(r1.getId(), joined.getId()));
        });
    }

    @Test
    void successorWithAnEntryEdgeFromAGroupOutsideBlocksTheSubtree() {
        // a2 also hangs from the running group: removing a1 would drag a2 out of a group that stays
        edges.add(new EdgeEntity(user, running.getId(), a2.getId()));

        assertThatThrownBy(() -> plan(true, a1)).isInstanceOfSatisfying(OutsideEdgesException.class,
                e -> assertThat(e.edges()).containsExactly(new EdgeKey(running.getId(), a2.getId())));
    }

    @Test
    void nonEmptyGroupNeedsRecursiveAndTakesAllDescendants() {
        assertThatThrownBy(() -> plan(false, aikido)).isInstanceOfSatisfying(RuleViolationException.class,
                e -> assertThat(e.code()).isEqualTo("recursive_required"));
        assertThat(plan(true, sport)).containsExactlyInAnyOrder(ids(sport, aikido, running, a1, a2, a3, r1));
        assertThat(plan(true, aikido)).containsExactlyInAnyOrder(ids(aikido, a1, a2, a3));
    }

    @Test
    void emptyGroupGoesWithoutRecursive() {
        var empty = add(ItemEntity.group(UUID.randomUUID(), user, sport, "Empty", null, now));

        assertThat(plan(false, empty)).containsExactly(empty.getId());
    }

    @Test
    void groupWithAnEdgeToANodeOutsideIsBlocked() {
        var other = node(running, a3);

        assertThatThrownBy(() -> plan(true, aikido)).isInstanceOfSatisfying(OutsideEdgesException.class,
                e -> assertThat(e.edges()).containsExactly(new EdgeKey(a3.getId(), other.getId())));
    }

    @Test
    void doneAndArchivedFollowTheSameRules() {
        a3.moveTo(Status.ACTIVE, null, LocalDate.now());
        a3.moveTo(Status.ARCHIVED, null, LocalDate.now());

        assertThat(plan(false, a3)).containsExactly(a3.getId());
        assertThatThrownBy(() -> plan(false, a2)).isInstanceOf(RuleViolationException.class);
    }

    @Test
    void theRootCannotBeDeletedNotEvenRecursively() {
        assertThatThrownBy(() -> plan(true, root)).isInstanceOfSatisfying(RuleViolationException.class,
                e -> assertThat(e.code()).isEqualTo("root_not_deletable"));
        assertThatThrownBy(() -> plan(true, r1, root)).isInstanceOf(RuleViolationException.class);
    }

    @Test
    void anUnknownIdIsNotFound() {
        assertThatThrownBy(() -> DeletionRules.plan(items, edges, List.of(r1.getId(), UUID.randomUUID()), true))
                .isInstanceOf(NotFoundException.class);
    }
}
