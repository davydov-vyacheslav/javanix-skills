package com.javanix.skill.tree.edge;

import com.javanix.skill.tree.common.RuleViolationException;
import com.javanix.skill.tree.edge.EdgeKey;
import java.util.List;

/** {@code subtree_has_outside_edges}: the edges that tie the deleted set to the rest of the tree. */
public class OutsideEdgesException extends RuleViolationException {

    private final List<EdgeKey> edges;

    OutsideEdgesException(List<EdgeKey> edges) {
        super("subtree_has_outside_edges", "The items to delete have edges to or from items that stay.");
        this.edges = edges;
    }

    public List<EdgeKey> edges() {
        return edges;
    }
}
