package com.javanix.skill.tree;

import static org.assertj.core.api.Assertions.assertThat;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.portal.testkit.Parallel;
import com.javanix.skill.testkit.TestUsers;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import org.junit.jupiter.api.RepeatedTest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;

/**
 * Creates with the same client id sent at the same moment by one user: every tree mutation takes the user's root-row lock
 * first, so they run one at a time, one creates (201) and the rest are idempotent repeats (200). Never a server error.
 * (Two different users racing with the same new id meet the primary key: {@code ConcurrencyTests}.)
 */
@IntegrationTest
class ParallelCreateTests {

    @Autowired Api api;
    @Autowired TestUsers users;

    @RepeatedTest(5)
    void theSameNewGroupIdSentSixTimesAtOnceGivesOneGroup() {
        var user = users.create();
        var root = new TreeKit(api).rootId(user);
        var id = UUID.randomUUID().toString();
        var calls = new ArrayList<Callable<Integer>>();
        for (int i = 0; i < 6; i++) {
            calls.add(() -> api.as(user).send(HttpMethod.POST, "/api/v1/groups", """
                    {"id":"%s","parentId":"%s","title":"Sport","color":"red"}""".formatted(id, root)).raw().getStatus());
        }

        var statuses = Parallel.run(calls);

        assertThat(statuses).containsOnly(200, 201);
        assertThat(statuses).filteredOn(s -> s == 201).hasSize(1);
        assertThat(api.as(user).get("/api/v1/tree").<List<String>>json("$.items[?(@.id == '" + id + "')].id")).hasSize(1);
    }

    @RepeatedTest(5)
    void theSameNewNodeIdSentSixTimesAtOnceGivesOneNodeAndOneEdge() {
        var user = users.create();
        var group = new TreeKit(api).group(user);
        var id = UUID.randomUUID().toString();
        var calls = new ArrayList<Callable<Integer>>();
        for (int i = 0; i < 6; i++) {
            calls.add(() -> api.as(user).send(HttpMethod.POST, "/api/v1/nodes", """
                    {"id":"%s","parentId":"%s","title":"1 dan","predecessorIds":[]}""".formatted(id, group)).raw().getStatus());
        }

        var statuses = Parallel.run(calls);

        assertThat(statuses).containsOnly(200, 201);
        assertThat(statuses).filteredOn(s -> s == 201).hasSize(1);
        var tree = api.as(user).get("/api/v1/tree");
        assertThat(tree.<List<String>>json("$.items[?(@.id == '" + id + "')].id")).hasSize(1);
        assertThat(tree.<List<String>>json("$.edges[?(@.successorId == '" + id + "')].successorId")).hasSize(1);
    }
}
