package com.javanix.skill.tree;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.javanix.portal.web.InvalidRequestException;
import com.javanix.skill.tree.common.RuleViolationException;
import com.javanix.skill.tree.item.ItemEntity;
import com.javanix.skill.tree.item.Status;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

class ItemEntityTests {

    private static final Instant NOW = Instant.parse("2026-01-01T00:00:00Z");
    private static final LocalDate TODAY = LocalDate.of(2026, 6, 15);
    private final UUID user = UUID.randomUUID();
    private final ItemEntity root = ItemEntity.root(UUID.randomUUID(), user, "Root", NOW);
    private final ItemEntity branch = ItemEntity.group(UUID.randomUUID(), user, root, "Sport", "red", NOW);

    @Test
    void branchNeedsAColour() {
        assertThatThrownBy(() -> ItemEntity.group(UUID.randomUUID(), user, root, "Sport", null, NOW))
                .isInstanceOf(InvalidRequestException.class);
    }

    @Test
    void groupBelowABranchHasNoColour() {
        assertThatThrownBy(() -> ItemEntity.group(UUID.randomUUID(), user, branch, "Aikido", "red", NOW))
                .isInstanceOf(InvalidRequestException.class);
        assertThat(ItemEntity.group(UUID.randomUUID(), user, branch, "Aikido", null, NOW).getColor()).isNull();
    }

    @Test
    void blankTitleIsRejected() {
        assertThatThrownBy(() -> ItemEntity.group(UUID.randomUUID(), user, branch, "  ", null, NOW))
                .isInstanceOf(InvalidRequestException.class);
    }

    @Test
    void newNodeIsNotStartedWithoutDates() {
        var node = ItemEntity.node(UUID.randomUUID(), user, branch, "1 dan", null, null, NOW);

        assertThat(node.getStatus()).isEqualTo(Status.NOT_STARTED);
        assertThat(node.getStartedOn()).isNull();
        assertThat(node.getColor()).isNull();
    }

    @Test
    void updateGroupRejectsRootEmptyAndColourOnNonBranch() {
        var group = ItemEntity.group(UUID.randomUUID(), user, branch, "Aikido", null, NOW);

        assertThatThrownBy(() -> root.updateGroup("x", null, root, null)).isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> group.updateGroup(null, null, branch, null)).isInstanceOf(InvalidRequestException.class);
        assertThatThrownBy(() -> group.updateGroup(null, "blue", branch, null)).isInstanceOf(InvalidRequestException.class);
    }

    @Test
    void updateGroupIsPartial() {
        branch.updateGroup("Fitness", null, root, null);
        assertThat(branch.getTitle()).isEqualTo("Fitness");
        assertThat(branch.getColor()).isEqualTo("red");

        branch.updateGroup(null, "blue", root, null);
        assertThat(branch.getTitle()).isEqualTo("Fitness");
        assertThat(branch.getColor()).isEqualTo("blue");
    }

    @Test
    void staleVersionIsAConflict() {
        ReflectionTestUtils.setField(branch, "version", 3L);

        assertThatThrownBy(() -> branch.updateGroup("x", null, root, 2L))
                .isInstanceOfSatisfying(RuleViolationException.class, e -> assertThat(e.code()).isEqualTo("version_conflict"));
        branch.updateGroup("x", null, root, 3L);
        assertThat(branch.getTitle()).isEqualTo("x");
    }

    @Test
    void updateNodeReplacesAsAWhole() {
        var node = ItemEntity.node(UUID.randomUUID(), user, branch, "1 dan", LocalDate.of(2026, 5, 1), "d", NOW);

        node.updateNode("2 dan", null, null, null, null, null, null, TODAY);

        assertThat(node.getTitle()).isEqualTo("2 dan");
        assertThat(node.getDeadline()).isNull();
        assertThat(node.getDetails()).isNull();
    }

    @Test
    void dateNotApplicableToTheStatusIsInvalid() {
        var node = ItemEntity.node(UUID.randomUUID(), user, branch, "1 dan", null, null, NOW);
        var day = LocalDate.of(2026, 1, 1);

        assertThatThrownBy(() -> node.updateNode("t", null, null, day, null, null, null, TODAY))
                .isInstanceOfSatisfying(RuleViolationException.class, e -> assertThat(e.code()).isEqualTo("invalid_date"));
        assertThatThrownBy(() -> node.updateNode("t", null, null, null, day, null, null, TODAY))
                .isInstanceOf(RuleViolationException.class);
        assertThatThrownBy(() -> node.updateNode("t", null, null, null, null, day, null, TODAY))
                .isInstanceOf(RuleViolationException.class);
    }

    @Test
    void terminalNodeIsFrozenButTitleAndDetailsCanChange() {
        var node = ItemEntity.node(UUID.randomUUID(), user, branch, "1 dan", LocalDate.of(2026, 5, 1), null, NOW);
        ReflectionTestUtils.setField(node, "status", Status.DONE);

        assertCode(() -> node.updateNode("t", LocalDate.of(2026, 6, 1), null, null, null, null, null, TODAY),
                "terminal_node_frozen");
        node.updateNode("renamed", LocalDate.of(2026, 5, 1), "notes", null, null, null, null, TODAY);
        assertThat(node.getTitle()).isEqualTo("renamed");
        assertThat(node.getDetails()).isEqualTo("notes");
    }

    private ItemEntity node() {
        return ItemEntity.node(UUID.randomUUID(), user, branch, "1 dan", null, null, NOW);
    }

    private static void assertCode(Runnable action, String code) {
        assertThatThrownBy(action::run).isInstanceOfSatisfying(RuleViolationException.class,
                e -> assertThat(e.code()).isEqualTo(code));
    }

    @Test
    void chainIsNotStartedActiveThenDoneOrArchived() {
        var done = node();
        done.moveTo(Status.ACTIVE, LocalDate.of(2026, 6, 1), TODAY);
        done.moveTo(Status.DONE, null, TODAY);
        assertThat(done.getStartedOn()).isEqualTo(LocalDate.of(2026, 6, 1));
        assertThat(done.getCompletedOn()).isEqualTo(TODAY);

        var archived = node();
        archived.moveTo(Status.ACTIVE, null, TODAY);
        archived.moveTo(Status.ARCHIVED, TODAY, TODAY);
        assertThat(archived.getStatus()).isEqualTo(Status.ARCHIVED);
        assertThat(archived.getArchivedOn()).isEqualTo(TODAY);
        assertThat(archived.getCompletedOn()).isNull();
    }

    @Test
    void forbiddenTransitionsAreInvalid() {
        var fresh = node();
        assertCode(() -> fresh.moveTo(Status.DONE, null, TODAY), "invalid_transition");
        assertCode(() -> fresh.moveTo(Status.ARCHIVED, null, TODAY), "invalid_transition");

        var done = node();
        done.moveTo(Status.ACTIVE, null, TODAY);
        done.moveTo(Status.DONE, null, TODAY);
        for (var to : List.of(Status.NOT_STARTED, Status.DONE, Status.ARCHIVED)) {
            assertCode(() -> done.moveTo(to, null, TODAY), "invalid_transition");
        }
        assertCode(() -> branch.requireTransition(Status.ACTIVE), "invalid_transition");
    }

    @Test
    void futureDateAndClosingBeforeStartAreInvalidAndChangeNothing() {
        var node = node();
        assertCode(() -> node.moveTo(Status.ACTIVE, TODAY.plusDays(1), TODAY), "invalid_date");
        assertThat(node.getStatus()).isEqualTo(Status.NOT_STARTED);

        node.moveTo(Status.ACTIVE, TODAY, TODAY);
        assertCode(() -> node.moveTo(Status.DONE, TODAY.minusDays(1), TODAY), "invalid_date");
        assertCode(() -> node.moveTo(Status.ARCHIVED, TODAY.plusDays(1), TODAY), "invalid_date");
        assertThat(node.getStatus()).isEqualTo(Status.ACTIVE);
        assertThat(node.getCompletedOn()).isNull();
    }

    @Test
    void closingOnTheStartDayIsAllowed() {
        var node = node();
        node.moveTo(Status.ACTIVE, TODAY, TODAY);
        node.moveTo(Status.DONE, TODAY, TODAY);
        assertThat(node.getCompletedOn()).isEqualTo(TODAY);
    }

    @Test
    void activeNodeStartDateIsCorrectedUnderTheChecks() {
        var node = node();
        node.moveTo(Status.ACTIVE, TODAY.minusDays(10), TODAY);

        node.updateNode("t", null, null, TODAY.minusDays(5), null, null, null, TODAY);
        assertThat(node.getStartedOn()).isEqualTo(TODAY.minusDays(5));
        assertCode(() -> node.updateNode("t", null, null, TODAY.plusDays(1), null, null, null, TODAY), "invalid_date");
        assertCode(() -> node.updateNode("t", null, null, null, TODAY, null, null, TODAY), "invalid_date");
        assertThat(node.getStartedOn()).isEqualTo(TODAY.minusDays(5));
    }

    @Test
    void terminalDatesAreFrozenUnlessResentUnchanged() {
        var node = node();
        node.moveTo(Status.ACTIVE, TODAY.minusDays(10), TODAY);
        node.moveTo(Status.DONE, TODAY.minusDays(2), TODAY);

        node.updateNode("t", null, null, TODAY.minusDays(10), TODAY.minusDays(2), null, null, TODAY);
        assertCode(() -> node.updateNode("t", null, null, TODAY.minusDays(5), null, null, null, TODAY),
                "terminal_node_frozen");
        assertCode(() -> node.updateNode("t", null, null, null, TODAY.minusDays(1), null, null, TODAY),
                "terminal_node_frozen");
        assertCode(() -> node.updateNode("t", null, null, null, null, TODAY.minusDays(3), null, TODAY),
                "terminal_node_frozen");
        assertThat(node.getCompletedOn()).isEqualTo(TODAY.minusDays(2));
    }

    @Test
    void reopenKeepsTheStartAndClearsTheClosingDate() {
        for (var to : List.of(Status.DONE, Status.ARCHIVED)) {
            var node = node();
            node.moveTo(Status.ACTIVE, TODAY.minusDays(10), TODAY);
            node.moveTo(to, TODAY.minusDays(2), TODAY);

            node.moveTo(Status.ACTIVE, null, TODAY);

            assertThat(node.getStatus()).isEqualTo(Status.ACTIVE);
            assertThat(node.getStartedOn()).isEqualTo(TODAY.minusDays(10));
            assertThat(node.getCompletedOn()).isNull();
            assertThat(node.getArchivedOn()).isNull();
        }
    }

    @Test
    void reopenTakesNoDate() {
        var node = node();
        node.moveTo(Status.ACTIVE, null, TODAY);
        node.moveTo(Status.DONE, null, TODAY);

        assertThatThrownBy(() -> node.moveTo(Status.ACTIVE, TODAY, TODAY)).isInstanceOf(InvalidRequestException.class);
        assertThat(node.getStatus()).isEqualTo(Status.DONE);
    }
}
