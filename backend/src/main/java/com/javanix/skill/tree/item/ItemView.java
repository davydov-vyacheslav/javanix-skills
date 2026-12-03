package com.javanix.skill.tree.item;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** An item as the API shows it: the stored fields plus the colour inherited from its branch. */
public record ItemView(UUID id, Kind kind, UUID parentId, String title, String color, String effectiveColor,
        Instant createdAt, Long version, Status status, LocalDate deadline, LocalDate startedOn,
        LocalDate completedOn, LocalDate archivedOn, String details) {

    static ItemView of(ItemEntity i, String effectiveColor) {
        return new ItemView(i.getId(), i.getKind(), i.getParentId(), i.getTitle(), i.getColor(), effectiveColor,
                i.getCreatedAt(), i.getVersion(), i.getStatus(), i.getDeadline(), i.getStartedOn(),
                i.getCompletedOn(), i.getArchivedOn(), i.getDetails());
    }
}
