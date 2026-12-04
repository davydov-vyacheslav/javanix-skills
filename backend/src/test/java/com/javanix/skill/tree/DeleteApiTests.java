package com.javanix.skill.tree;

import static org.assertj.core.api.Assertions.assertThat;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.skill.testkit.TestUsers;
import com.javanix.skill.testkit.TestUsers.TestUser;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;

@IntegrationTest
class DeleteApiTests {

    @Autowired Api api;
    @Autowired TestUsers users;

    private TreeKit kit() {
        return new TreeKit(api);
    }

    private Api.Res delete(TestUser user, boolean recursive, String... ids) {
        return api.as(user).send(HttpMethod.POST, "/api/v1/items:delete", """
                {"ids":["%s"],"recursive":%s}""".formatted(String.join("\",\"", ids), recursive));
    }

    private List<String> itemIds(TestUser user) {
        return api.as(user).get("/api/v1/tree").json("$.items[*].id");
    }

    private int edgeCount(TestUser user) {
        return api.as(user).get("/api/v1/tree").<List<?>>json("$.edges").size();
    }

    @Test
    void leafNodeIsDeletedWithItsEdges() {
        var user = users.create();
        var group = kit().group(user);
        var first = kit().node(user, group);
        var last = kit().node(user, group, first);

        delete(user, false, last).expect(204);

        assertThat(itemIds(user)).contains(first).doesNotContain(last);
        assertThat(kit().predecessorsOf(user, last)).isEmpty();
        assertThat(edgeCount(user)).isEqualTo(1);
    }

    @Test
    void doneAndArchivedLeavesAreDeletedLikeAnyOther() {
        var user = users.create();
        var group = kit().group(user);
        var done = kit().done(user, group);
        var archived = kit().node(user, group);
        kit().transition(user, archived, "active", null).expect(200);
        kit().transition(user, archived, "archived", null).expect(200);

        delete(user, false, done, archived).expect(204);

        assertThat(itemIds(user)).doesNotContain(done, archived);
    }

    @Test
    void duplicateIdsAreOneId() {
        var user = users.create();
        var node = kit().node(user, kit().group(user));

        delete(user, false, node, node).expect(204);

        assertThat(itemIds(user)).doesNotContain(node);
    }

    @Test
    void nodeWithSuccessorsNeedsRecursiveAndNothingIsDeleted() {
        var user = users.create();
        var group = kit().group(user);
        var first = kit().node(user, group);
        kit().node(user, group, first);
        var before = itemIds(user);

        var res = delete(user, false, first).expectProblem(409, "recursive_required");

        assertThat(res.<List<String>>json("$.itemIds")).containsExactly(first);
        assertThat(itemIds(user)).isEqualTo(before);
    }

    @Test
    void recursiveDeletesTheSubtreeAndLeavesTheRest() {
        var user = users.create();
        var group = kit().group(user);
        var first = kit().node(user, group);
        var second = kit().node(user, group, first);
        var third = kit().node(user, group, second);
        var other = kit().node(user, group);

        delete(user, true, second).expect(204);

        assertThat(itemIds(user)).contains(first, other).doesNotContain(second, third);
        assertThat(edgeCount(user)).isEqualTo(2);
    }

    @Test
    void subtreeWithAnOutsideEdgeIsRejectedWithTheEdgesListed() {
        var user = users.create();
        var group = kit().group(user);
        var first = kit().node(user, group);
        var second = kit().node(user, group, first);
        var outside = kit().node(user, group);
        kit().edge(user, outside, second).expect(201);
        var before = itemIds(user);

        var res = delete(user, true, first).expectProblem(409, "subtree_has_outside_edges");

        assertThat(res.<List<String>>json("$.edges[*].predecessorId")).containsExactly(outside);
        assertThat(res.<List<String>>json("$.edges[*].successorId")).containsExactly(second);
        assertThat(itemIds(user)).isEqualTo(before);
    }

    @Test
    void groupDeletionNeedsRecursiveAndTakesTheDescendants() {
        var user = users.create();
        var group = kit().group(user);
        var node = kit().node(user, group);

        delete(user, false, group).expectProblem(409, "recursive_required");
        delete(user, true, group).expect(204);

        assertThat(itemIds(user)).doesNotContain(group, node);
        assertThat(edgeCount(user)).isZero();
    }

    @Test
    void groupWithAnEdgeToANodeOutsideIsRejected() {
        var user = users.create();
        var group = kit().group(user);
        var node = kit().node(user, group);
        var otherGroup = kit().group(user);
        kit().node(user, otherGroup, node);

        delete(user, true, group).expectProblem(409, "subtree_has_outside_edges");

        assertThat(itemIds(user)).contains(group, node);
    }

    @Test
    void theRootIsNotDeletable() {
        var user = users.create();

        delete(user, true, kit().rootId(user)).expectProblem(409, "root_not_deletable");
    }

    @Test
    void batchIsAtomicWhenOneIdCannotBeDeleted() {
        var user = users.create();
        var group = kit().group(user);
        var leaf = kit().node(user, group);
        var first = kit().node(user, group);
        kit().node(user, group, first);

        delete(user, false, leaf, first).expectProblem(409, "recursive_required");
        delete(user, true, leaf, UUID.randomUUID().toString()).expectNotFound();
        delete(user, true, leaf, kit().rootId(user)).expectProblem(409, "root_not_deletable");

        assertThat(itemIds(user)).contains(leaf, first);
    }

    @Test
    void anotherUsersItemsAreNotFoundAndStayIntact() {
        var f = users.two();
        var group = kit().group(f.a());
        var foreign = kit().node(f.a(), group);
        var own = kit().node(f.b(), kit().group(f.b()));

        delete(f.b(), false, foreign).expectNotFound();
        delete(f.b(), true, own, foreign).expectNotFound();
        delete(f.b(), true, group).expectNotFound();

        assertThat(itemIds(f.a())).contains(group, foreign);
        assertThat(itemIds(f.b())).contains(own);
    }

    @Test
    void emptyIdListIsInvalid() {
        var user = users.create();

        api.as(user).send(HttpMethod.POST, "/api/v1/items:delete", "{\"ids\":[]}").expectProblem(400, "validation");
    }
}
