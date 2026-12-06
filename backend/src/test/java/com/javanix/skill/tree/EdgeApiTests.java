package com.javanix.skill.tree;

import static org.assertj.core.api.Assertions.assertThat;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.skill.testkit.TestUsers;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

@IntegrationTest
class EdgeApiTests {

    @Autowired Api api;
    @Autowired TestUsers users;

    private TreeKit kit() {
        return new TreeKit(api);
    }

    @Test
    void edgeIsCreatedOnceAndRepeatIsIdempotent() {
        var user = users.create();
        var group = kit().group(user);
        var a = kit().node(user, group);
        var b = kit().node(user, group);

        var created = kit().edge(user, a, b).expect(201);
        kit().edge(user, a, b).expect(200);

        assertThat(created.<String>json("$.predecessorId")).isEqualTo(a);
        assertThat(kit().predecessorsOf(user, b)).containsExactlyInAnyOrder(group, a);
    }

    @Test
    void cycleIsRejectedIncludingSelfAndLongCycles() {
        var user = users.create();
        var group = kit().group(user);
        var a = kit().node(user, group);
        var b = kit().node(user, group, a);
        var c = kit().node(user, group, b);

        kit().edge(user, c, a).expectProblem(409, "would_create_cycle");
        kit().edge(user, b, a).expectProblem(409, "would_create_cycle");
        kit().edge(user, a, a).expectProblem(409, "would_create_cycle");
        kit().edge(user, a, c).expect(201);
    }

    @Test
    void unfinishedPredecessorCannotPrecedeAStartedNode() {
        var user = users.create();
        var group = kit().group(user);
        var started = kit().node(user, group);
        kit().transition(user, started, "active", null).expect(200);
        var pending = kit().node(user, group);

        kit().edge(user, pending, started).expectProblem(409, "edge_violates_invariant");

        kit().transition(user, pending, "active", null).expect(200);
        kit().edge(user, pending, started).expectProblem(409, "edge_violates_invariant");
        kit().transition(user, pending, "done", null).expect(200);
        kit().edge(user, pending, started).expect(201);
    }

    @Test
    void doneToDoneEdgeIsAllowedAndNotStartedNodeAcceptsAnyUnarchivedPredecessor() {
        var user = users.create();
        var group = kit().group(user);
        var first = kit().done(user, group);
        var second = kit().done(user, group);
        var active = kit().node(user, group);
        kit().transition(user, active, "active", null).expect(200);
        var fresh = kit().node(user, group);

        kit().edge(user, first, second).expect(201);
        kit().edge(user, active, fresh).expect(201);
    }

    @Test
    void archivedNodeCannotBeAPredecessorOnEdgeOrNodeCreation() {
        var user = users.create();
        var group = kit().group(user);
        var archived = kit().node(user, group);
        kit().transition(user, archived, "active", null).expect(200);
        kit().transition(user, archived, "archived", null).expect(200);
        var other = kit().node(user, group);
        var before = api.as(user).get("/api/v1/tree").<List<?>>json("$.items").size();

        kit().edge(user, archived, other).expectProblem(409, "edge_violates_invariant");
        kit().createNode(user, group, archived).expectProblem(409, "edge_violates_invariant");

        var tree = api.as(user).get("/api/v1/tree");
        assertThat(tree.<List<?>>json("$.items")).hasSize(before);
    }

    @Test
    void onlyTheOwnParentGroupMayBeAGroupPredecessor() {
        var user = users.create();
        var group = kit().group(user);
        var otherGroup = kit().group(user);
        var node = kit().node(user, group);

        kit().edge(user, otherGroup, node).expectProblem(400, "validation");
        kit().edge(user, node, group).expectNotFound();
    }

    @Test
    void entryEdgeCanBeReaddedAfterRewiring() {
        var user = users.create();
        var group = kit().group(user);
        var a = kit().node(user, group);
        var b = kit().node(user, group);

        kit().removeEdge(user, group, b).expectProblem(409, "last_incoming_edge");
        kit().edge(user, a, b).expect(201);
        kit().removeEdge(user, group, b).expect(204);
        assertThat(kit().predecessorsOf(user, b)).containsExactly(a);
        kit().edge(user, group, b).expect(201);
        kit().removeEdge(user, a, b).expect(204);
        assertThat(kit().predecessorsOf(user, b)).containsExactly(group);
    }

    @Test
    void removingTheLastTaskEdgeMakesTheNodeAnEntryNodeAgain() {
        var user = users.create();
        var group = kit().group(user);
        var a = kit().node(user, group);
        var b = kit().node(user, group, a);
        assertThat(kit().predecessorsOf(user, b)).containsExactly(a);

        kit().removeEdge(user, a, b).expect(204);

        assertThat(kit().predecessorsOf(user, b)).containsExactly(group);
        kit().removeEdge(user, group, b).expectProblem(409, "last_incoming_edge");
    }

    @Test
    void activeSuccessorLosingItsOnlyPredecessorStaysActiveAndBecomesEntry() {
        var user = users.create();
        var group = kit().group(user);
        var a = kit().done(user, group);
        var b = kit().node(user, group, a);
        kit().transition(user, b, "active", null).expect(200);

        kit().removeEdge(user, a, b).expect(204);

        assertThat(kit().predecessorsOf(user, b)).containsExactly(group);
        api.as(user).get("/api/v1/tree").<List<String>>json("$.items[?(@.id == '%s')].status".formatted(b))
                .forEach(s -> assertThat(s).isEqualTo("active"));
    }

    @Test
    void rewiringKeepsTheNewEdgeWhenTheOldOneIsRemoved() {
        var user = users.create();
        var group = kit().group(user);
        var a = kit().done(user, group);
        var c = kit().done(user, group);
        var b = kit().node(user, group, a);

        kit().edge(user, c, b).expect(201);
        kit().removeEdge(user, a, b).expect(204);

        assertThat(kit().predecessorsOf(user, b)).containsExactly(c);
    }

    @Test
    void edgeBetweenClosedNodesCanBeRemoved() {
        var user = users.create();
        var group = kit().group(user);
        var first = kit().done(user, group);
        var second = kit().done(user, group, first);

        kit().removeEdge(user, first, second).expect(204);

        assertThat(kit().predecessorsOf(user, second)).containsExactly(group);
    }

    @Test
    void edgeFromADoneNodeToAnArchivedOrOpenNodeCanBeRemoved() {
        var user = users.create();
        var group = kit().group(user);
        var done = kit().done(user, group);
        var archived = kit().node(user, group, done);
        kit().transition(user, archived, "active", null).expect(200);
        kit().transition(user, archived, "archived", null).expect(200);
        var open = kit().node(user, group, done);
        kit().edge(user, group, open).expect(201);

        kit().removeEdge(user, done, archived).expect(204);
        kit().removeEdge(user, done, open).expect(204);

        assertThat(kit().predecessorsOf(user, archived)).containsExactly(group);
        assertThat(kit().predecessorsOf(user, open)).containsExactly(group);
    }

    @Test
    void removingAMissingEdgeIs404() {
        var user = users.create();
        var group = kit().group(user);
        var a = kit().node(user, group);
        var b = kit().node(user, group);

        kit().removeEdge(user, a, b).expectNotFound();
        kit().removeEdge(user, UUID.randomUUID().toString(), b).expectNotFound();
        kit().edge(user, a, b).expect(201);
        kit().removeEdge(user, a, b).expect(204);
        kit().removeEdge(user, a, b).expectNotFound();
    }

    @Test
    void edgesOfAnotherUserAreInvisible() {
        var f = users.two();
        var group = kit().group(f.a());
        var a = kit().node(f.a(), group);
        var b = kit().node(f.a(), group);
        kit().edge(f.a(), a, b).expect(201);
        var ownGroup = kit().group(f.b());
        var own = kit().node(f.b(), ownGroup);

        kit().edge(f.b(), a, b).expectNotFound();
        kit().edge(f.b(), a, own).expectNotFound();
        kit().edge(f.b(), own, b).expectNotFound();
        kit().removeEdge(f.b(), a, b).expectNotFound();
        assertThat(kit().predecessorsOf(f.a(), b)).contains(a);
        kit().removeEdge(f.b(), a, b).expectNotFound();
        kit().removeEdge(f.b(), group, b).expectNotFound();
        assertThat(kit().predecessorsOf(f.a(), b)).containsExactlyInAnyOrder(group, a);
    }
}
