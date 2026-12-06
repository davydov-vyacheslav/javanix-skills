package com.javanix.skill.tree;

import static org.assertj.core.api.Assertions.assertThat;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.skill.testkit.TestUsers;
import com.javanix.skill.testkit.TestUsers.TestUser;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;

/** Reopen of a terminal node and the freeze of its dates (rules in CLAUDE.md). */
@IntegrationTest
class ReopenApiTests {

    @Autowired Api api;
    @Autowired TestUsers users;

    private TreeKit kit() {
        return new TreeKit(api);
    }

    private static String daysAgo(int days) {
        return LocalDate.now(ZoneOffset.UTC).minusDays(days).toString();
    }

    private String archived(TestUser user, String group) {
        var node = kit().node(user, group);
        kit().transition(user, node, "active", daysAgo(5)).expect(200);
        kit().transition(user, node, "archived", daysAgo(2)).expect(200);
        return node;
    }

    private Api.Res patch(TestUser user, String node, String body) {
        return api.as(user).patch("/api/v1/nodes/" + node, body);
    }

    @Test
    void doneNodeWithoutOrWithNotStartedSuccessorsIsReopened() {
        var user = users.create();
        var group = kit().group(user);
        var node = kit().node(user, group);
        kit().transition(user, node, "active", daysAgo(5)).expect(200);
        kit().transition(user, node, "done", daysAgo(1)).expect(200);
        var next = kit().node(user, group, node);

        var reopened = kit().transition(user, node, "active", null).expect(200);

        assertThat(reopened.<String>json("$.status")).isEqualTo("active");
        assertThat(reopened.<String>json("$.startedOn")).isEqualTo(daysAgo(5));
        assertThat(reopened.<Object>json("$.completedOn")).isNull();
        assertThat(reopened.<Integer>json("$.version")).isEqualTo(3);
        assertThat(kit().predecessorsOf(user, next)).containsExactly(node);
        // and it can be closed again, with a new date
        kit().transition(user, node, "done", daysAgo(0)).expect(200);
    }

    @Test
    void archivedNodeIsAlwaysReopened() {
        var user = users.create();
        var node = archived(user, kit().group(user));

        var reopened = kit().transition(user, node, "active", null).expect(200);

        assertThat(reopened.<String>json("$.status")).isEqualTo("active");
        assertThat(reopened.<String>json("$.startedOn")).isEqualTo(daysAgo(5));
        assertThat(reopened.<Object>json("$.archivedOn")).isNull();
        assertThat(reopened.<Object>json("$.completedOn")).isNull();
    }

    @Test
    void startedSuccessorsBlockTheReopenAndAreReported() {
        var user = users.create();
        var group = kit().group(user);
        var node = kit().done(user, group);
        var active = kit().node(user, group, node);
        kit().transition(user, active, "active", null).expect(200);
        var done = kit().done(user, group, node);
        var archived = kit().node(user, group, node);
        kit().transition(user, archived, "active", null).expect(200);
        kit().transition(user, archived, "archived", null).expect(200);
        kit().node(user, group, node);

        var rejected = kit().transition(user, node, "active", null).expectProblem(409, "reopen_blocked_by_successors");

        assertThat(rejected.<List<String>>json("$.itemIds")).containsExactlyInAnyOrder(active, done, archived);
        assertThat(api.as(user).get("/api/v1/tree")
                .<List<String>>json("$.items[?(@.id == '%s')].status".formatted(node))).containsExactly("done");
    }

    @Test
    void reopenOfANodeThatIsNotTerminalIsInvalid() {
        var user = users.create();
        var node = kit().node(user, kit().group(user));

        kit().transition(user, node, "active", null).expect(200);
        // already active: a repeated or stale reopen changes nothing
        kit().transition(user, node, "active", null).expectProblem(409, "invalid_transition");
    }

    @Test
    void reopenTakesNoDateAndEveryOtherMoveOutOfTerminalStaysInvalid() {
        var user = users.create();
        var node = kit().done(user, kit().group(user));

        kit().transition(user, node, "active", daysAgo(0)).expectProblem(400, "validation");
        kit().transition(user, node, "done", null).expectProblem(409, "invalid_transition");
        kit().transition(user, node, "archived", null).expectProblem(409, "invalid_transition");
        kit().transition(user, node, "active", null).expect(200);
    }

    @Test
    void reopenIsTheWayToCorrectDates() {
        var user = users.create();
        var group = kit().group(user);
        var first = kit().done(user, group);
        var other = kit().node(user, group);
        var node = kit().node(user, group, first);
        kit().transition(user, node, "active", daysAgo(5)).expect(200);
        kit().transition(user, node, "done", daysAgo(1)).expect(200);

        kit().transition(user, node, "active", null).expect(200);
        patch(user, node, "{\"title\":\"x\",\"startedOn\":\"%s\"}".formatted(daysAgo(6))).expect(200);
        kit().edge(user, other, node).expectProblem(409, "edge_violates_invariant");
        kit().edge(user, group, node).expect(201);
        kit().removeEdge(user, group, node).expect(204);
        kit().transition(user, node, "done", daysAgo(0)).expect(200);

        assertThat(patch(user, node, "{\"title\":\"x\"}").expect(200).<String>json("$.startedOn")).isEqualTo(daysAgo(6));
    }

    @Test
    void datesOfATerminalNodeAreFrozen() {
        var user = users.create();
        var group = kit().group(user);
        for (var node : List.of(kit().done(user, group), archived(user, group))) {
            patch(user, node, "{\"title\":\"x\",\"deadline\":\"2030-01-01\"}").expectProblem(409, "terminal_node_frozen");
            patch(user, node, "{\"title\":\"x\",\"startedOn\":\"%s\"}".formatted(daysAgo(9)))
                    .expectProblem(409, "terminal_node_frozen");
            patch(user, node, "{\"title\":\"x\",\"completedOn\":\"%s\"}".formatted(daysAgo(1)))
                    .expectProblem(409, "terminal_node_frozen");
            patch(user, node, "{\"title\":\"x\",\"archivedOn\":\"%s\"}".formatted(daysAgo(1)))
                    .expectProblem(409, "terminal_node_frozen");
        }
    }

    @Test
    void titleAndDetailsOfATerminalNodeStayEditable() {
        var user = users.create();
        var group = kit().group(user);
        for (var node : List.of(kit().done(user, group), archived(user, group))) {
            var edited = patch(user, node, "{\"title\":\"Renamed\",\"details\":\"notes\"}").expect(200);

            assertThat(edited.<String>json("$.title")).isEqualTo("Renamed");
            assertThat(edited.<String>json("$.details")).isEqualTo("notes");
        }
    }

    @Test
    void edgesOfATerminalNodeFollowTheEdgeRules() {
        var user = users.create();
        var group = kit().group(user);
        var first = kit().done(user, group);
        var second = kit().done(user, group);
        var fresh = kit().node(user, group);
        var tail = kit().node(user, group);

        kit().edge(user, first, second).expect(201);
        kit().removeEdge(user, first, second).expect(204);
        kit().edge(user, first, second).expect(201);
        kit().edge(user, second, fresh).expect(201);
        kit().edge(user, second, tail).expect(201);
        assertThat(kit().predecessorsOf(user, second)).containsExactlyInAnyOrder(group, first);
    }

    @Test
    void terminalNodesAreStillDeletedWithTheirEdges() {
        var user = users.create();
        var group = kit().group(user);
        var first = kit().done(user, group);
        var second = kit().done(user, group, first);

        api.as(user).send(HttpMethod.POST, "/api/v1/items:delete",
                "{\"ids\":[\"%s\"],\"recursive\":true}".formatted(first)).expect(204);

        var tree = api.as(user).get("/api/v1/tree");
        assertThat(tree.<List<String>>json("$.items[*].id")).doesNotContain(first, second);
        assertThat(tree.<List<?>>json("$.edges[?(@.predecessorId == '%s')]".formatted(first))).isEmpty();
    }

    @Test
    void anotherUsersNodeIs404AndStaysTerminal() {
        var f = users.two();
        var group = kit().group(f.a());
        var node = kit().done(f.a(), group);

        kit().transition(f.b(), node, "active", null).expectNotFound();
        patch(f.b(), node, "{\"title\":\"x\"}").expectNotFound();
        assertThat(api.as(f.a()).get("/api/v1/tree")
                .<List<String>>json("$.items[?(@.id == '%s')].status".formatted(node))).containsExactly("done");
    }
}
