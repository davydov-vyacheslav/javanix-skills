package com.javanix.skill.tree.edge;

import com.javanix.skill.tree.item.ItemView;
import java.util.List;

public record TreeView(List<ItemView> items, List<EdgeEntity> edges) {
}
