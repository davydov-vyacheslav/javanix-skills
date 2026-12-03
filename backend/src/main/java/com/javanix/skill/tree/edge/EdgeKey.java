package com.javanix.skill.tree.edge;

import java.io.Serializable;
import java.util.UUID;

public record EdgeKey(UUID predecessorId, UUID successorId) implements Serializable {
}
