package com.javanix.skill.tree;

import static org.assertj.core.api.Assertions.assertThat;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.skill.testkit.TestUsers;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

@IntegrationTest
class TreeExportTests {

    @Autowired Api api;
    @Autowired TestUsers users;

    @Test
    void exportContainsTheCallersItemsAndEdgesOnly() {
        var f = users.two();
        var kit = new TreeKit(api);
        var group = kit.group(f.a());
        var node = kit.node(f.a(), group);
        kit.node(f.b(), kit.group(f.b()));

        var export = api.as(f.a()).get("/api/v1/me/export").expect(200);

        assertThat(export.<List<String>>json("$.tree.items[*].id")).contains(group, node);
        assertThat(export.<List<String>>json("$.tree.edges[?(@.successorId == '%s')].predecessorId".formatted(node)))
                .containsExactly(group);
        assertThat(export.<Object>json("$.tree"))
                .isEqualTo(api.as(f.a()).get("/api/v1/tree").<Object>json("$"));
        var other = api.as(f.b()).get("/api/v1/me/export").expect(200);
        assertThat(other.body()).doesNotContain(group, node);
    }
}
