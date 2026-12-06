package com.javanix.skill.tree.item;

import com.javanix.portal.web.InvalidRequestException;
import com.javanix.portal.web.Violation;
import com.javanix.skill.tree.common.RuleViolationException;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PrimaryKeyJoinColumn;
import jakarta.persistence.SecondaryTable;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

/**
 * A group (the root, a branch, a nested group) or a node; the rules of both are plain methods here. Node data is the
 * secondary table {@code tree_node}, a branch's colour {@code tree_branch}; Hibernate writes no row for an item whose
 * columns there are all null, so a group has neither. Both tables carry the item's user_id (a composite foreign key
 * keeps it equal to the item's); it is mapped as a second write-only attribute, set only on the subtype that exists,
 * because a value there would make Hibernate write the row for every item.
 */
@Entity
@Table(name = "tree_item")
@SecondaryTable(name = "tree_node", pkJoinColumns = @PrimaryKeyJoinColumn(name = "item_id"))
@SecondaryTable(name = "tree_branch", pkJoinColumns = @PrimaryKeyJoinColumn(name = "item_id"))
public class ItemEntity {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false)
    private Kind kind;

    @Column(name = "parent_id", updatable = false)
    private UUID parentId;

    @Column(nullable = false)
    private String title;

    @Column(table = "tree_branch")
    private String color;

    @Column(table = "tree_branch", name = "user_id", updatable = false)
    private UUID branchUserId;

    @Column(table = "tree_node", name = "user_id", updatable = false)
    private UUID nodeUserId;

    @Enumerated(EnumType.STRING)
    @Column(table = "tree_node")
    private Status status;

    @Column(table = "tree_node")
    private LocalDate deadline;

    @Column(table = "tree_node", name = "started_on")
    private LocalDate startedOn;

    // completedOn / archivedOn of the API: which one it is follows from the status
    @Column(table = "tree_node", name = "closed_on")
    private LocalDate closedOn;

    @Column(table = "tree_node")
    private String details;

    @Version
    private Long version;

    protected ItemEntity() {
    }

    private ItemEntity(UUID id, UUID userId, Instant createdAt, Kind kind, UUID parentId, String title) {
        this.id = id;
        this.userId = userId;
        this.createdAt = createdAt;
        this.kind = kind;
        this.parentId = parentId;
        this.title = requireTitle(title);
    }

    public static ItemEntity root(UUID id, UUID userId, String title, Instant now) {
        return new ItemEntity(id, userId, now, Kind.GROUP, null, title);
    }

    /** A group directly under the root is a branch and needs a colour; anywhere else a colour is rejected. */
    public static ItemEntity group(UUID id, UUID userId, ItemEntity parent, String title, String color, Instant now) {
        var group = new ItemEntity(id, userId, now, Kind.GROUP, parent.id, title);
        if (parent.isRoot()) {
            if (color == null) {
                throw invalid("color", "A branch needs a colour.");
            }
            group.color = color;
            group.branchUserId = userId;
        } else if (color != null) {
            throw invalid("color", "Only a branch has a colour.");
        }
        return group;
    }

    public static ItemEntity node(UUID id, UUID userId, ItemEntity parent, String title, LocalDate deadline,
            String details, Instant now) {
        var node = new ItemEntity(id, userId, now, Kind.NODE, parent.id, title);
        node.nodeUserId = userId;
        node.status = Status.NOT_STARTED;
        node.deadline = deadline;
        node.details = details;
        return node;
    }

    /** Null arguments leave the field as it is. The root is fixed; a colour belongs to a branch only. */
    public void updateGroup(String title, String color, ItemEntity parent, Long expectedVersion) {
        if (title == null && color == null) {
            throw invalid("body", "At least one property is required.");
        }
        if (isRoot()) {
            throw invalid("body", "The root cannot be changed.");
        }
        if (color != null && !parent.isRoot()) {
            throw invalid("color", "Only a branch has a colour.");
        }
        checkVersion(expectedVersion);
        if (title != null) {
            this.title = requireTitle(title);
        }
        if (color != null) {
            this.color = color;
        }
    }

    /**
     * Title, deadline and details are replaced as a whole; the status dates are corrections, null leaves them. A
     * terminal node is frozen: its deadline and dates cannot change (reopen it first), title and details can. A date
     * that does not apply to the node's status is rejected, so is a date after {@code today} or a closing date before
     * the start.
     */
    public void updateNode(String title, LocalDate deadline, String details, LocalDate startedOn,
            LocalDate completedOn, LocalDate archivedOn, Long expectedVersion, LocalDate today) {
        var newStarted = startedOn != null ? startedOn : this.startedOn;
        var newClosed = completedOn != null ? completedOn : archivedOn != null ? archivedOn : closedOn;
        if (isTerminal() && !(Objects.equals(deadline, this.deadline) && Objects.equals(newStarted, this.startedOn)
                && Objects.equals(newClosed, this.closedOn))) {
            throw frozen();
        }
        if (startedOn != null && status == Status.NOT_STARTED || completedOn != null && status != Status.DONE
                || archivedOn != null && status != Status.ARCHIVED) {
            throw invalidDate("The date does not apply to the status of the node.");
        }
        for (var date : new LocalDate[] {startedOn, completedOn, archivedOn}) {
            requireNotFuture(date, today);
        }
        requireNotBefore(newClosed, newStarted);
        checkVersion(expectedVersion);
        this.title = requireTitle(title);
        this.deadline = deadline;
        this.details = details;
        this.startedOn = newStarted;
        this.closedOn = newClosed;
    }

    /**
     * {@code not_started -> active}, {@code active -> done}, {@code active -> archived} and the reopen of a terminal
     * node ({@code done}/{@code archived -> active}); whether the neighbours allow it is checked by the caller.
     */
    public void requireTransition(Status to) {
        var allowed = status == Status.NOT_STARTED && to == Status.ACTIVE
                || status == Status.ACTIVE && (to == Status.DONE || to == Status.ARCHIVED)
                || isTerminal() && to == Status.ACTIVE;
        if (isGroup() || !allowed) {
            throw new RuleViolationException("invalid_transition", "The status cannot change this way.");
        }
    }

    /**
     * The edge rules (unfinished predecessors, successors) are checked by the caller; a null date means today. A
     * reopen keeps {@code started_on}, clears the closing date and takes no date.
     */
    public void moveTo(Status to, LocalDate date, LocalDate today) {
        requireTransition(to);
        if (isTerminal()) {
            if (date != null) {
                throw invalid("date", "A reopen takes no date.");
            }
            closedOn = null;
            status = to;
            return;
        }
        var on = date != null ? date : today;
        requireNotFuture(on, today);
        if (to != Status.ACTIVE) {
            requireNotBefore(on, startedOn);
        }
        if (to == Status.ACTIVE) {
            startedOn = on;
        } else {
            closedOn = on;
        }
        status = to;
    }

    private static void requireNotFuture(LocalDate date, LocalDate today) {
        if (date != null && date.isAfter(today)) {
            throw invalidDate("The date is in the future.");
        }
    }

    private static void requireNotBefore(LocalDate closing, LocalDate started) {
        if (closing != null && closing.isBefore(started)) {
            throw invalidDate("The date is before the node was started.");
        }
    }

    private static RuleViolationException invalidDate(String detail) {
        return new RuleViolationException("invalid_date", detail);
    }

    private void checkVersion(Long expected) {
        if (expected != null && !expected.equals(version)) {
            throw new RuleViolationException("version_conflict", "The item was changed by someone else.");
        }
    }

    public boolean isTerminal() {
        return status == Status.DONE || status == Status.ARCHIVED;
    }

    /** A terminal node's dates do not change; the way out is a reopen. */
    public static RuleViolationException frozen() {
        return new RuleViolationException("terminal_node_frozen",
                "A done or archived node is frozen: reopen it to change its dates.");
    }

    private static final int MAX_TITLE_LENGTH = 20;

    private static String requireTitle(String title) {
        if (title == null || title.isBlank()) {
            throw invalid("title", "The title must not be blank.");
        }
        // stripped and counted in code points, as the valid_title check does (btrim, length)
        var stripped = title.strip();
        if (stripped.codePointCount(0, stripped.length()) > MAX_TITLE_LENGTH) {
            throw invalid("title", "The title must be at most " + MAX_TITLE_LENGTH + " characters.");
        }
        return stripped;
    }

    private static InvalidRequestException invalid(String field, String message) {
        return new InvalidRequestException(List.of(new Violation(field, message)));
    }

    public boolean isRoot() {
        return parentId == null;
    }

    public boolean isGroup() {
        return kind == Kind.GROUP;
    }

    public UUID getId() {
        return id;
    }

    public UUID getUserId() {
        return userId;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Kind getKind() {
        return kind;
    }

    public UUID getParentId() {
        return parentId;
    }

    public String getTitle() {
        return title;
    }

    public String getColor() {
        return color;
    }

    public Status getStatus() {
        return status;
    }

    public LocalDate getDeadline() {
        return deadline;
    }

    public LocalDate getStartedOn() {
        return startedOn;
    }

    public LocalDate getCompletedOn() {
        return status == Status.DONE ? closedOn : null;
    }

    public LocalDate getArchivedOn() {
        return status == Status.ARCHIVED ? closedOn : null;
    }

    public String getDetails() {
        return details;
    }

    public Long getVersion() {
        return version;
    }
}
