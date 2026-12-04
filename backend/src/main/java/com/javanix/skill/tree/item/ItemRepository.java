package com.javanix.skill.tree.item;

import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

/** Every finder takes the user id; the unscoped {@code existsById} only tells a foreign id (answered 404) from a free one. */
public interface ItemRepository extends JpaRepository<ItemEntity, UUID> {

    Optional<ItemEntity> findByIdAndUserId(UUID id, UUID userId);

    List<ItemEntity> findByUserIdOrderByCreatedAtAscIdAsc(UUID userId);

    long countByUserId(UUID userId);

    /** The user's root row, locked: every tree mutation takes it first, so mutations of one user run one at a time. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i.id from ItemEntity i where i.userId = :userId and i.parentId is null")
    UUID lockRoot(UUID userId);

    /** The foreign keys cascade to child items and edges; the persistence context is reset because rows vanish under it. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("delete from ItemEntity i where i.userId = :userId and i.id in :ids")
    void deleteByUserIdAndIdIn(UUID userId, Collection<UUID> ids);
}
