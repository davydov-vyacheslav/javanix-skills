package com.javanix.skill.tree.web;

import com.javanix.skill.api.model.Tree;
import com.javanix.skill.identity.AccountExportContributor;
import com.javanix.skill.tree.edge.TreeService;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** The tree block of {@code GET /me/export}: the same items and edges as {@code GET /tree}. */
@Component
class TreeExport implements AccountExportContributor {

    private final TreeService tree;
    private final TreeMapper mapper;

    TreeExport(TreeService tree, TreeMapper mapper) {
        this.tree = tree;
        this.mapper = mapper;
    }

    @Override
    public Optional<Tree> tree(UUID userId) {
        return Optional.of(mapper.toTree(tree.tree(userId)));
    }
}
