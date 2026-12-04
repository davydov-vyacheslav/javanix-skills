package com.javanix.skill.tree.item;

import com.javanix.portal.web.LimitReachedException;
import com.javanix.portal.web.NotFoundException;
import com.javanix.skill.common.Limits;
import com.javanix.skill.tree.common.RuleViolationException;
import com.javanix.skill.settings.SettingsService;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Creates, edits and reads groups and nodes; every lookup is scoped by the user id, a foreign id is a 404. */
@Service
public class ItemService {

    private final ItemRepository items;
    private final Clock clock;
    private final SettingsService settings;
    private final Limits limits;

    ItemService(ItemRepository items, Clock clock, SettingsService settings, Limits limits) {
        this.items = items;
        this.clock = clock;
        this.settings = settings;
        this.limits = limits;
    }

    @Transactional(readOnly = true)
    public List<ItemView> views(UUID userId) {
        var all = items.findByUserIdOrderByCreatedAtAscIdAsc(userId);
        var byId = new HashMap<UUID, ItemEntity>();
        all.forEach(i -> byId.put(i.getId(), i));
        return all.stream().map(i -> ItemView.of(i, effectiveColor(i, byId::get))).toList();
    }

    /** The user's only root, created with the account. */
    @Transactional
    public UUID createRoot(UUID userId, String title) {
        return items.save(ItemEntity.root(UUID.randomUUID(), userId, title, clock.instant())).getId();
    }

    /**
     * First call of every tree mutation (edges, transitions, deletion, creates, date edits): the read-then-write
     * rules are only sound when no other mutation of the user interleaves.
     */
    public void lockTree(UUID userId) {
        items.lockRoot(userId);
    }

    @Transactional
    public CreateResult createGroup(UUID userId, UUID id, UUID parentId, String title, String color) {
        lockTree(userId);
        var existing = repeat(userId, id, Kind.GROUP);
        if (existing != null) {
            return existing;
        }
        requireRoomForItem(userId);
        var group = items.saveAndFlush(ItemEntity.group(id, userId, group(userId, parentId), title, color, clock.instant()));
        return new CreateResult(view(userId, group), true);
    }

    /** The node alone; its edges (entry or from predecessors) are added by {@code TreeService.createNode}. */
    @Transactional
    public CreateResult createNode(UUID userId, UUID id, UUID parentId, String title, LocalDate deadline,
            String details) {
        lockTree(userId);
        var existing = repeat(userId, id, Kind.NODE);
        if (existing != null) {
            return existing;
        }
        requireRoomForItem(userId);
        var node = items.saveAndFlush(
                ItemEntity.node(id, userId, group(userId, parentId), title, deadline, details, clock.instant()));
        return new CreateResult(view(userId, node), true);
    }

    @Transactional
    public ItemView updateGroup(UUID userId, UUID id, String title, String color, Long version) {
        var group = group(userId, id);
        var parent = group.isRoot() ? group : group(userId, group.getParentId());
        group.updateGroup(title, color, parent, version);
        return view(userId, items.saveAndFlush(group));
    }

    @Transactional
    public ItemView updateNode(UUID userId, UUID id, String title, LocalDate deadline, String details,
            LocalDate startedOn, LocalDate completedOn, LocalDate archivedOn, Long version) {
        lockTree(userId);
        var node = node(userId, id);
        node.updateNode(title, deadline, details, startedOn, completedOn, archivedOn, version, settings.today(userId));
        return view(userId, items.saveAndFlush(node));
    }

    // a repeat of a create that succeeded is answered before this and never counts; called under the tree lock
    private void requireRoomForItem(UUID userId) {
        if (items.countByUserId(userId) >= limits.maxItems()) {
            throw new LimitReachedException();
        }
    }

    // an owned id of the same kind is an idempotent repeat, an owned id of the other kind is a conflict; an id of
    // someone else is 404 like any foreign resource (the only unscoped lookup)
    private CreateResult repeat(UUID userId, UUID id, Kind kind) {
        var own = items.findByIdAndUserId(id, userId);
        if (own.isPresent() && own.get().getKind() == kind) {
            return new CreateResult(view(userId, own.get()), false);
        }
        if (own.isPresent()) {
            throw new RuleViolationException("id_conflict", "The id is already taken.");
        }
        if (items.existsById(id)) {
            throw new NotFoundException();
        }
        return null;
    }

    public ItemEntity item(UUID userId, UUID id) {
        return items.findByIdAndUserId(id, userId).orElseThrow(NotFoundException::new);
    }

    public ItemEntity node(UUID userId, UUID id) {
        return items.findByIdAndUserId(id, userId).filter(i -> !i.isGroup()).orElseThrow(NotFoundException::new);
    }

    private ItemEntity group(UUID userId, UUID id) {
        return items.findByIdAndUserId(id, userId).filter(ItemEntity::isGroup).orElseThrow(NotFoundException::new);
    }

    public ItemView view(UUID userId, ItemEntity item) {
        return ItemView.of(item, effectiveColor(item,
                id -> items.findByIdAndUserId(id, userId).orElseThrow(NotFoundException::new)));
    }

    // a branch has its own colour, everything below inherits the nearest one above; the root has none
    private static String effectiveColor(ItemEntity item, Function<UUID, ItemEntity> lookup) {
        var current = item;
        while (current.getColor() == null && current.getParentId() != null) {
            current = lookup.apply(current.getParentId());
        }
        return current.getColor();
    }
}
