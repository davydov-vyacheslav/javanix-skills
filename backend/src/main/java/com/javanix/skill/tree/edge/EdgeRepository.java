package com.javanix.skill.tree.edge;

import com.javanix.skill.tree.item.ItemEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface EdgeRepository extends JpaRepository<EdgeEntity, EdgeKey> {

    List<EdgeEntity> findByUserId(UUID userId);

    long countByUserId(UUID userId);

    Optional<EdgeEntity> findByUserIdAndPredecessorIdAndSuccessorId(UUID userId, UUID predecessorId, UUID successorId);

    long countByUserIdAndSuccessorId(UUID userId, UUID successorId);

    /** Predecessors of a node, groups (entry edge) included. */
    @Query("select i from ItemEntity i join EdgeEntity e on e.predecessorId = i.id "
            + "where e.userId = :userId and e.successorId = :id")
    List<ItemEntity> predecessors(UUID userId, UUID id);

    @Query("select i from ItemEntity i join EdgeEntity e on e.successorId = i.id "
            + "where e.userId = :userId and e.predecessorId = :id")
    List<ItemEntity> successors(UUID userId, UUID id);
}
