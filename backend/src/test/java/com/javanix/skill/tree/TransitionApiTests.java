package com.javanix.skill.tree;

import static org.assertj.core.api.Assertions.assertThat;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.skill.testkit.TestUsers;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

@IntegrationTest
class TransitionApiTests {

    @Autowired Api api;
    @Autowired TestUsers users;

    private TreeKit kit() {
        return new TreeKit(api);
    }

    private static String today() {
        return LocalDate.now(ZoneOffset.UTC).toString();
    }

    private String status(TestUsers.TestUser user, String node) {
        return api.as(user).get("/api/v1/tree").<List<String>>json("$.items[?(@.id == '%s')].status".formatted(node)).get(0);
    }

    @Test
    void nodeGoesThroughTheChainAndStoresTheDatesDefaultingToToday() {
        var user = users.create();
        var node = kit().node(user, kit().group(user));

        var started = kit().transition(user, node, "active", null).expect(200);
        assertThat(started.<String>json("$.status")).isEqualTo("active");
        assertThat(started.<String>json("$.startedOn")).isEqualTo(today());
        assertThat(started.<Object>json("$.completedOn")).isNull();

        var done = kit().transition(user, node, "done", today()).expect(200);
        assertThat(done.<String>json("$.status")).isEqualTo("done");
        assertThat(done.<String>json("$.completedOn")).isEqualTo(today());
        assertThat(done.<Integer>json("$.version")).isEqualTo(2);
    }

    @Test
    void activeNodeCanBeArchivedWithItsOwnDate() {
        var user = users.create();
        var node = kit().node(user, kit().group(user));
        var start = LocalDate.now(ZoneOffset.UTC).minusDays(3).toString();
        kit().transition(user, node, "active", start).expect(200);

        var archived = kit().transition(user, node, "archived", null).expect(200);

        assertThat(archived.<String>json("$.archivedOn")).isEqualTo(today());
        assertThat(archived.<String>json("$.startedOn")).isEqualTo(start);
    }

    @Test
    void startNeedsEveryPredecessorNodeDoneButNotTheEntryGroup() {
        var user = users.create();
        var group = kit().group(user);
        var first = kit().node(user, group);
        var second = kit().node(user, group);
        var third = kit().node(user, group, first, second);
        kit().transition(user, first, "active", null).expect(200);
        kit().transition(user, first, "done", null).expect(200);

        var rejected = kit().transition(user, third, "active", null).expectProblem(409, "predecessors_not_done");

        assertThat(rejected.<List<String>>json("$.itemIds")).containsExactly(second);
        assertThat(status(user, third)).isEqualTo("not_started");
        kit().transition(user, second, "active", null).expect(200);
        kit().transition(user, third, "active", null).expectProblem(409, "predecessors_not_done");
        kit().transition(user, second, "done", null).expect(200);
        kit().transition(user, third, "active", null).expect(200);
    }

    @Test
    void archiveIsRejectedWhileSuccessorsExist() {
        var user = users.create();
        var group = kit().group(user);
        var node = kit().node(user, group);
        var next = kit().node(user, group, node);
        kit().transition(user, node, "active", null).expect(200);

        var rejected = kit().transition(user, node, "archived", null).expectProblem(409, "has_successors");

        assertThat(rejected.<List<String>>json("$.itemIds")).containsExactly(next);
        assertThat(status(user, node)).isEqualTo("active");
    }

    @Test
    void forbiddenTransitionsAreInvalid() {
        var user = users.create();
        var group = kit().group(user);
        var fresh = kit().node(user, group);
        kit().transition(user, fresh, "done", null).expectProblem(409, "invalid_transition");
        kit().transition(user, fresh, "archived", null).expectProblem(409, "invalid_transition");
        kit().transition(user, fresh, "active", null).expect(200);
        kit().transition(user, fresh, "active", null).expectProblem(409, "invalid_transition");

        var done = kit().done(user, group);
        var archived = kit().node(user, group);
        kit().transition(user, archived, "active", null).expect(200);
        kit().transition(user, archived, "archived", null).expect(200);
        // the only way out of a terminal status is the reopen (ReopenApiTests)
        for (var to : List.of("done", "archived")) {
            kit().transition(user, done, to, null).expectProblem(409, "invalid_transition");
            kit().transition(user, archived, to, null).expectProblem(409, "invalid_transition");
        }
        assertThat(status(user, done)).isEqualTo("done");
    }

    @Test
    void groupAndUnknownStatusAreRejected() {
        var user = users.create();
        var group = kit().group(user);

        kit().transition(user, group, "active", null).expectNotFound();
        kit().transition(user, kit().node(user, group), "not_started", null).expectProblem(400, "validation");
    }

    @Test
    void futureDateAndClosingBeforeStartAreInvalidDates() {
        var user = users.create();
        var node = kit().node(user, kit().group(user));
        var tomorrow = LocalDate.now(ZoneOffset.UTC).plusDays(2).toString();

        kit().transition(user, node, "active", tomorrow).expectProblem(409, "invalid_date");
        assertThat(status(user, node)).isEqualTo("not_started");
        kit().transition(user, node, "active", null).expect(200);
        kit().transition(user, node, "done", LocalDate.now(ZoneOffset.UTC).minusDays(1).toString())
                .expectProblem(409, "invalid_date");
        kit().transition(user, node, "done", tomorrow).expectProblem(409, "invalid_date");
        assertThat(status(user, node)).isEqualTo("active");
    }

    @Test
    void todayIsTheDateInTheUsersTimeZone() {
        var user = users.create();
        var zone = ZoneId.of("Pacific/Kiritimati");
        api.as(user).patch("/api/v1/settings", "{\"timezone\":\"Pacific/Kiritimati\"}").expect(200);
        var node = kit().node(user, kit().group(user));
        var today = LocalDate.now(zone);

        var started = kit().transition(user, node, "active", null).expect(200);

        assertThat(started.<String>json("$.startedOn")).isEqualTo(today.toString());
        kit().transition(user, node, "done", today.plusDays(1).toString()).expectProblem(409, "invalid_date");
        // two days ahead of UTC's calendar but still today in Kiritimati: accepted
        kit().transition(user, node, "done", today.toString()).expect(200);
    }

    @Test
    void activeNodeStartCanBeCorrectedAndTerminalDatesAreFrozen() {
        var user = users.create();
        var node = kit().node(user, kit().group(user));
        var start = LocalDate.now(ZoneOffset.UTC).minusDays(10);
        kit().transition(user, node, "active", start.toString()).expect(200);
        var path = "/api/v1/nodes/" + node;

        var corrected = api.as(user).patch(path, "{\"title\":\"x\",\"startedOn\":\"%s\"}".formatted(start.plusDays(2)))
                .expect(200);
        assertThat(corrected.<String>json("$.startedOn")).isEqualTo(start.plusDays(2).toString());
        api.as(user).patch(path, "{\"title\":\"x\",\"startedOn\":\"%s\"}".formatted(start.plusDays(40)))
                .expectProblem(409, "invalid_date");
        api.as(user).patch(path, "{\"title\":\"x\",\"completedOn\":\"%s\"}".formatted(start)).expectProblem(409, "invalid_date");
        kit().transition(user, node, "done", null).expect(200);
        // frozen: a changed date or deadline, but the stored values may be resent
        api.as(user).patch(path, "{\"title\":\"x\",\"completedOn\":\"%s\"}".formatted(start.plusDays(3)))
                .expectProblem(409, "terminal_node_frozen");
        api.as(user).patch(path, "{\"title\":\"x\",\"startedOn\":\"%s\"}".formatted(start))
                .expectProblem(409, "terminal_node_frozen");
        api.as(user).patch(path, "{\"title\":\"x\",\"deadline\":\"2030-01-01\"}").expectProblem(409, "terminal_node_frozen");
        api.as(user).patch(path, "{\"title\":\"y\",\"startedOn\":\"%s\"}".formatted(start.plusDays(2))).expect(200);
        var tree = api.as(user).get("/api/v1/tree");
        assertThat(tree.<List<String>>json("$.items[?(@.id == '%s')].startedOn".formatted(node)))
                .containsExactly(start.plusDays(2).toString());
    }

    @Test
    void anotherUsersNodeIs404() {
        var f = users.two();
        var node = kit().node(f.a(), kit().group(f.a()));

        kit().transition(f.b(), node, "active", null).expectNotFound();
        assertThat(status(f.a(), node)).isEqualTo("not_started");
    }
}
