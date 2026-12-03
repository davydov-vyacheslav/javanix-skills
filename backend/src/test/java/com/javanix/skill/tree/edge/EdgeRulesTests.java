package com.javanix.skill.tree.edge;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.javanix.skill.common.InvalidRequestException;
import com.javanix.skill.tree.common.RuleViolationException;
import com.javanix.skill.tree.item.ItemEntity;
import com.javanix.skill.tree.item.Status;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class EdgeRulesTests {

    private static final LocalDate TODAY = LocalDate.of(2026, 6, 15);
    private final UUID user = UUID.randomUUID();
    private final ItemEntity root = ItemEntity.root(UUID.randomUUID(), user, "Root", Instant.EPOCH);
    private final ItemEntity branch = ItemEntity.group(UUID.randomUUID(), user, root, "Sport", "red", Instant.EPOCH);

    private ItemEntity node(Status status) {
        var node = ItemEntity.node(UUID.randomUUID(), user, branch, "n", null, null, Instant.EPOCH);
        if (status != Status.NOT_STARTED) {
            node.moveTo(Status.ACTIVE, null, TODAY);
        }
        if (status == Status.DONE || status == Status.ARCHIVED) {
            node.moveTo(status, null, TODAY);
        }
        return node;
    }

    private static void assertInvariantViolation(ItemEntity predecessor, ItemEntity successor) {
        assertThatThrownBy(() -> EdgeRules.checkEdge(predecessor, successor)).isInstanceOfSatisfying(
                RuleViolationException.class, e -> assertThat(e.code()).isEqualTo("edge_violates_invariant"));
    }

    @Test
    void startedSuccessorNeedsADonePredecessorNode() {
        for (var successor : List.of(Status.ACTIVE, Status.DONE, Status.ARCHIVED)) {
            assertInvariantViolation(node(Status.NOT_STARTED), node(successor));
            assertInvariantViolation(node(Status.ACTIVE), node(successor));
            assertThatCode(() -> EdgeRules.checkEdge(node(Status.DONE), node(successor))).doesNotThrowAnyException();
        }
    }

    @Test
    void notStartedSuccessorAcceptsAnyPredecessorExceptArchived() {
        var successor = node(Status.NOT_STARTED);
        for (var predecessor : List.of(Status.NOT_STARTED, Status.ACTIVE, Status.DONE)) {
            assertThatCode(() -> EdgeRules.checkEdge(node(predecessor), successor)).doesNotThrowAnyException();
        }
        assertInvariantViolation(node(Status.ARCHIVED), successor);
    }

    @Test
    void archivedNodeHasNoSuccessorsEvenWhenTheSuccessorIsArchivedToo() {
        assertInvariantViolation(node(Status.ARCHIVED), node(Status.ARCHIVED));
    }

    @Test
    void ownParentGroupIsAlwaysSatisfiedForAnyStatus() {
        for (var status : Status.values()) {
            assertThatCode(() -> EdgeRules.checkEdge(branch, node(status))).doesNotThrowAnyException();
        }
    }

    @Test
    void otherGroupIsNotAPredecessor() {
        var other = ItemEntity.group(UUID.randomUUID(), user, root, "Skills", "blue", Instant.EPOCH);

        assertThatThrownBy(() -> EdgeRules.checkEdge(other, node(Status.NOT_STARTED)))
                .isInstanceOf(InvalidRequestException.class);
    }

    @Test
    void historyEdgesBetweenClosedNodesCannotBeRemoved() {
        for (var p : List.of(Status.DONE, Status.ARCHIVED)) {
            for (var s : List.of(Status.DONE, Status.ARCHIVED)) {
                assertThatThrownBy(() -> EdgeRules.checkRemovable(node(p), node(s)))
                        .isInstanceOfSatisfying(RuleViolationException.class,
                                e -> assertThat(e.code()).isEqualTo("edge_violates_invariant"));
            }
        }
        assertThatCode(() -> EdgeRules.checkRemovable(node(Status.DONE), node(Status.ACTIVE))).doesNotThrowAnyException();
        assertThatCode(() -> EdgeRules.checkRemovable(branch, node(Status.DONE))).doesNotThrowAnyException();
    }

    @Test
    void reachesFollowsEdgesAndDetectsCycles() {
        var a = UUID.randomUUID();
        var b = UUID.randomUUID();
        var c = UUID.randomUUID();
        var edges = List.of(new EdgeEntity(user, a, b), new EdgeEntity(user, b, c), new EdgeEntity(user, a, c));

        assertThat(EdgeRules.reaches(edges, a, c)).isTrue();
        assertThat(EdgeRules.reaches(edges, c, a)).isFalse();
        assertThat(EdgeRules.reaches(edges, a, a)).isTrue();
        assertThat(EdgeRules.reaches(List.of(), a, b)).isFalse();
    }
}
