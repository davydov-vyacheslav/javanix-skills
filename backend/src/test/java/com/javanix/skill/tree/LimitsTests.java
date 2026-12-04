package com.javanix.skill.tree;

import static org.assertj.core.api.Assertions.assertThat;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.skill.testkit.TestUsers;
import com.javanix.skill.testkit.TestUsers.TestUser;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.test.context.TestPropertySource;

/**
 * The per-user limits and the body limit, with small ones so that the tests stay fast (a context of its own): 40 items
 * (the sample dataset of a new user, about 30, still fits), 40 edges, 3000 bytes.
 */
@IntegrationTest
@TestPropertySource(properties = {"skills.limits.max-items=40", "skills.limits.max-edges=40",
        "portal.limits.max-body-bytes=3000"})
class LimitsTests {

    @Autowired Api api;
    @Autowired TestUsers users;

    private int items(TestUser user) {
        return api.as(user).get("/api/v1/tree").expect(200).<List<?>>json("$.items").size();
    }

    private int edges(TestUser user) {
        return api.as(user).get("/api/v1/tree").expect(200).<List<?>>json("$.edges").size();
    }

    private Api.Res createNode(TestUser user, String id, String parent) {
        return api.as(user).send(HttpMethod.POST, "/api/v1/nodes", """
                {"id":"%s","parentId":"%s","title":"1 dan","predecessorIds":[]}""".formatted(id, parent));
    }

    /** Root, a branch and a group, then nodes under the group until the user holds {@code total} items. */
    private String fillTo(TestUser user, int total) {
        var kit = new TreeKit(api);
        var group = kit.group(user);
        while (items(user) < total) {
            kit.node(user, group);
        }
        return group;
    }

    @Test
    void aUserCannotCreateMoreItemsThanTheLimit() {
        var user = users.create();
        var group = fillTo(user, 39);

        createNode(user, UUID.randomUUID().toString(), group).expect(201);
        assertThat(items(user)).isEqualTo(40);

        createNode(user, UUID.randomUUID().toString(), group).expectProblem(422, "limit_reached");
        api.as(user).send(HttpMethod.POST, "/api/v1/groups", """
                {"id":"%s","parentId":"%s","title":"One more"}""".formatted(UUID.randomUUID(), group))
                .expectProblem(422, "limit_reached");
        assertThat(items(user)).isEqualTo(40);
    }

    @Test
    void repeatingACreateThatSucceededIsNotAnotherItem() {
        var user = users.create();
        var group = fillTo(user, 39);
        var last = UUID.randomUUID().toString();
        createNode(user, last, group).expect(201);

        createNode(user, last, group).expect(200);

        assertThat(items(user)).isEqualTo(40);
    }

    @Test
    void theItemLimitIsPerUser() {
        var full = users.create();
        var other = users.create();
        var group = fillTo(full, 40);
        createNode(full, UUID.randomUUID().toString(), group).expectProblem(422, "limit_reached");

        var kit = new TreeKit(api);
        createNode(other, UUID.randomUUID().toString(), kit.group(other)).expect(201);
    }

    @Test
    void aUserCannotCreateMoreEdgesThanTheLimit() {
        var user = users.create();
        var kit = new TreeKit(api);
        var group = kit.group(user);
        var nodes = new ArrayList<String>();
        for (int i = 0; i < 30; i++) {
            nodes.add(kit.node(user, group));
        }
        assertThat(edges(user)).isEqualTo(30);
        for (int i = 1; i <= 10; i++) {
            edge(user, nodes.get(0), nodes.get(i)).expect(201);
        }
        assertThat(edges(user)).isEqualTo(40);

        edge(user, nodes.get(0), nodes.get(11)).expectProblem(422, "limit_reached");
        // the edge that exists is a repeat, not a new edge
        edge(user, nodes.get(0), nodes.get(1)).expect(200);
        assertThat(edges(user)).isEqualTo(40);
    }

    @Test
    void aNodeWhoseEntryEdgeWouldPassTheEdgeLimitIsNotCreatedAtAll() {
        var user = users.create();
        var kit = new TreeKit(api);
        var group = kit.group(user);
        var nodes = new ArrayList<String>();
        for (int i = 0; i < 30; i++) {
            nodes.add(kit.node(user, group));
        }
        for (int i = 1; i <= 10; i++) {
            edge(user, nodes.get(0), nodes.get(i)).expect(201);
        }
        var itemsBefore = items(user);

        createNode(user, UUID.randomUUID().toString(), group).expectProblem(422, "limit_reached");

        // the node was rolled back with its edge
        assertThat(items(user)).isEqualTo(itemsBefore);
        assertThat(edges(user)).isEqualTo(40);
    }

    private Api.Res edge(TestUser user, String predecessor, String successor) {
        return api.as(user).send(HttpMethod.POST, "/api/v1/edges", """
                {"predecessorId":"%s","successorId":"%s"}""".formatted(predecessor, successor));
    }

    @Test
    void aBodyAboveTheLimitIsAnswered413BeforeTheSecurityChain() {
        var user = users.create();
        var big = "{\"locale\":\"" + "x".repeat(3500) + "\"}";

        api.as(user).send(HttpMethod.PATCH, "/api/v1/settings", big).expectProblem(413, "payload_too_large");
        // an anonymous request without a CSRF token meets the size check first, not 401 or 403
        api.noCsrf().send(HttpMethod.PATCH, "/api/v1/settings", big).expectProblem(413, "payload_too_large");
        api.as(user).patch("/api/v1/settings", "{\"locale\":\"ru\"}").expect(200);
    }
}
