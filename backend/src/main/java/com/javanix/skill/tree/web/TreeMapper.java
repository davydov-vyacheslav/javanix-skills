package com.javanix.skill.tree.web;

import com.javanix.skill.api.model.Edge;
import com.javanix.skill.api.model.Tree;
import com.javanix.skill.api.model.TreeItem;
import com.javanix.skill.common.ApiMapping;
import com.javanix.skill.tree.edge.EdgeEntity;
import com.javanix.skill.tree.item.ItemView;
import com.javanix.skill.tree.edge.TreeView;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", uses = ApiMapping.class)
interface TreeMapper {

    TreeItem toItem(ItemView item);

    Edge toEdge(EdgeEntity edge);

    Tree toTree(TreeView tree);
}
