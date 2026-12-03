package com.javanix.skill.tree.edge;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.util.UUID;

/** Dependency predecessor -> successor; a group as predecessor makes it an entry edge. */
@Entity
@Table(name = "tree_edge")
@IdClass(EdgeKey.class)
public class EdgeEntity {

    @Id
    @Column(name = "predecessor_id", updatable = false)
    private UUID predecessorId;

    @Id
    @Column(name = "successor_id", updatable = false)
    private UUID successorId;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    protected EdgeEntity() {
    }

    public EdgeEntity(UUID userId, UUID predecessorId, UUID successorId) {
        this.userId = userId;
        this.predecessorId = predecessorId;
        this.successorId = successorId;
    }

    public UUID getPredecessorId() {
        return predecessorId;
    }

    public UUID getSuccessorId() {
        return successorId;
    }

    public UUID getUserId() {
        return userId;
    }
}
