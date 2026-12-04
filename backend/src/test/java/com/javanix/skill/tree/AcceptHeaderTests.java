package com.javanix.skill.tree;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.skill.testkit.TestUsers;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;

/**
 * Operations without a success body (204) must not be limited to problem+json: a client that sends
 * {@code Accept: application/json} gets the 204, and an error as a problem, not a 406.
 */
@IntegrationTest
class AcceptHeaderTests {

    private static final String JSON = "application/json";

    @Autowired Api api;
    @Autowired TestUsers users;

    @Test
    void deleteItemsAnswers204ToAnAcceptJsonClient() {
        var user = users.create();
        var kit = new TreeKit(api);
        var node = kit.node(user, kit.group(user));

        api.as(user).accepting(JSON).send(HttpMethod.POST, "/api/v1/items:delete", "{\"ids\":[\"%s\"]}".formatted(node))
                .expect(204);
        api.as(user).accepting(JSON).send(HttpMethod.POST, "/api/v1/items:delete", "{\"ids\":[\"%s\"]}".formatted(node))
                .expectNotFound();
    }

    @Test
    void deleteEdgeAnswers204ToAnAcceptJsonClient() {
        var user = users.create();
        var kit = new TreeKit(api);
        var group = kit.group(user);
        var first = kit.node(user, group);
        var second = kit.node(user, group, first);
        kit.edge(user, group, second).expect(201);

        api.as(user).accepting(JSON).delete("/api/v1/edges/%s/%s".formatted(first, second)).expect(204);
        api.as(user).accepting(JSON).delete("/api/v1/edges/%s/%s".formatted(UUID.randomUUID(), second))
                .expectNotFound();
    }
}
