package com.javanix.skill.tree;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.skill.testkit.TestUsers;
import com.javanix.skill.testkit.TestUsers.TestUser;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;

@IntegrationTest
class ItemApiTests {

    @Autowired Api api;
    @Autowired TestUsers users;
    @Autowired JdbcTemplate jdbc;

    private String rootId(TestUser user) {
        return api.as(user).get("/api/v1/tree").expect(200).<List<String>>json("$.items[?(@.parentId == null)].id").get(0);
    }

    private static String first(Api.Res tree, String id, String property) {
        return tree.<List<String>>json("$.items[?(@.id == '%s')].%s".formatted(id, property)).get(0);
    }

    private Api.Res post(TestUser user, String path, String json) {
        return api.as(user).send(HttpMethod.POST, path, json);
    }

    private String branch(TestUser user, String color) {
        var id = UUID.randomUUID().toString();
        post(user, "/api/v1/groups", """
                {"id":"%s","parentId":"%s","title":"Sport","color":"%s"}""".formatted(id, rootId(user), color)).expect(201);
        return id;
    }

    private String group(TestUser user, String parent) {
        var id = UUID.randomUUID().toString();
        post(user, "/api/v1/groups", """
                {"id":"%s","parentId":"%s","title":"Aikido"}""".formatted(id, parent)).expect(201);
        return id;
    }

    private Api.Res node(TestUser user, String parent, String extra) {
        var id = UUID.randomUUID().toString();
        return post(user, "/api/v1/nodes", """
                {"id":"%s","parentId":"%s","title":"1 dan"%s}""".formatted(id, parent, extra));
    }

    @Test
    void newUserHasOnlyTheRoot() {
        var user = users.create();

        var tree = api.as(user).get("/api/v1/tree").expect(200);

        assertThat(tree.<List<?>>json("$.items")).hasSize(1);
        assertThat(tree.<List<?>>json("$.edges")).isEmpty();
        assertThat(tree.<String>json("$.items[0].kind")).isEqualTo("group");
        assertThat(tree.<Object>json("$.items[0].effectiveColor")).isNull();
    }

    @Test
    void branchGroupAndNodeInheritTheColourAndTheNodeGetsItsEntryEdge() {
        var user = users.create();
        var branch = branch(user, "teal");
        var group = group(user, branch);
        var node = node(user, group, ",\"deadline\":\"2030-01-02\",\"details\":\"notes\"").expect(201);

        assertThat(node.<String>json("$.status")).isEqualTo("not_started");
        assertThat(node.<String>json("$.effectiveColor")).isEqualTo("teal");
        assertThat(node.<Object>json("$.color")).isNull();
        assertThat(node.<String>json("$.deadline")).isEqualTo("2030-01-02");
        var tree = api.as(user).get("/api/v1/tree").expect(200);
        assertThat(tree.<List<?>>json("$.items")).hasSize(4);
        assertThat(tree.<String>json("$.items[1].id")).isEqualTo(branch);
        assertThat(tree.<String>json("$.items[2].id")).isEqualTo(group);
        assertThat(tree.<String>json("$.items[2].effectiveColor")).isEqualTo("teal");
        assertThat(tree.<List<?>>json("$.edges")).hasSize(1);
        assertThat(tree.<String>json("$.edges[0].predecessorId")).isEqualTo(group);
        assertThat(tree.<String>json("$.edges[0].successorId")).isEqualTo(node.<String>json("$.id"));
    }

    @Test
    void nodeWithPredecessorsGetsThoseEdgesInsteadOfTheEntryEdge() {
        var user = users.create();
        var group = group(user, branch(user, "red"));
        var first = node(user, group, "").expect(201).<String>json("$.id");

        var second = node(user, group, ",\"predecessorIds\":[\"%s\"]".formatted(first)).expect(201).<String>json("$.id");

        var tree = api.as(user).get("/api/v1/tree");
        assertThat(tree.<List<?>>json("$.edges")).hasSize(2);
        assertThat(tree.<List<String>>json("$.edges[?(@.successorId == '%s')].predecessorId".formatted(second)))
                .containsExactly(first);
    }

    @Test
    void successorChainIsTypedNodeByNodeEachWithOneEdge() {
        var user = users.create();
        var group = group(user, branch(user, "red"));
        var first = node(user, group, "").expect(201).<String>json("$.id");

        var second = node(user, group, ",\"predecessorIds\":[\"%s\"]".formatted(first));
        second.expect(201);
        var third = node(user, group, ",\"predecessorIds\":[\"%s\"]".formatted(second.<String>json("$.id")))
                .expect(201).<String>json("$.id");

        var tree = api.as(user).get("/api/v1/tree");
        assertThat(first(tree, third, "status")).isEqualTo("not_started");
        assertThat(first(tree, third, "parentId")).isEqualTo(group);
        assertThat(tree.<List<?>>json("$.edges")).hasSize(3);
    }

    @Test
    void rejectedSuccessorLeavesNoNodeBehind() {
        var f = users.two();
        var group = group(f.a(), branch(f.a(), "red"));
        var own = node(f.a(), group, "").expect(201).<String>json("$.id");
        var foreignGroup = group(f.b(), branch(f.b(), "red"));
        var foreign = node(f.b(), foreignGroup, "").expect(201).<String>json("$.id");
        var before = api.as(f.a()).get("/api/v1/tree");

        // the second predecessor is foreign: the whole request is a 404 and the first edge is not kept
        node(f.a(), group, ",\"predecessorIds\":[\"%s\",\"%s\"]".formatted(own, foreign)).expectNotFound();
        post(f.a(), "/api/v1/nodes", "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"%s\",\"predecessorIds\":[\"%s\"]}"
                .formatted(UUID.randomUUID(), group, "a".repeat(21), own)).expectProblem(400, "validation");

        var after = api.as(f.a()).get("/api/v1/tree");
        assertThat(after.<List<?>>json("$.items")).hasSameSizeAs(before.<List<?>>json("$.items"));
        assertThat(after.<List<?>>json("$.edges")).hasSameSizeAs(before.<List<?>>json("$.edges"));
    }

    @Test
    void predecessorMustBeANodeOfTheUser() {
        var f = users.two();
        var group = group(f.a(), branch(f.a(), "red"));
        var foreign = node(f.a(), group, "").expect(201).<String>json("$.id");
        var ownGroup = group(f.b(), branch(f.b(), "red"));

        node(f.b(), ownGroup, ",\"predecessorIds\":[\"%s\"]".formatted(foreign)).expectNotFound();
        node(f.a(), group, ",\"predecessorIds\":[\"%s\"]".formatted(group)).expectNotFound();
    }

    @Test
    void createIsIdempotentAndAForeignIdIsNotFound() {
        var f = users.two();
        var root = rootId(f.a());
        var id = UUID.randomUUID().toString();
        var body = """
                {"id":"%s","parentId":"%s","title":"Sport","color":"red"}""".formatted(id, root);
        post(f.a(), "/api/v1/groups", body).expect(201);

        var again = post(f.a(), "/api/v1/groups", body.replace("red", "blue")).expect(200);

        assertThat(again.<String>json("$.color")).isEqualTo("red");
        assertThat(api.as(f.a()).get("/api/v1/tree").<List<?>>json("$.items")).hasSize(2);
        post(f.b(), "/api/v1/groups", body.replace(root, rootId(f.b()))).expectProblem(404, null);
        var nodeBody = "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"x\"}".formatted(id, rootId(f.b()));
        post(f.b(), "/api/v1/nodes", nodeBody).expectProblem(404, null);
    }

    @Test
    void nodeCreateIsIdempotentWithoutADuplicateEdge() {
        var user = users.create();
        var group = group(user, branch(user, "red"));
        var id = UUID.randomUUID().toString();
        var body = """
                {"id":"%s","parentId":"%s","title":"1 dan"}""".formatted(id, group);

        post(user, "/api/v1/nodes", body).expect(201);
        post(user, "/api/v1/nodes", body).expect(200);

        assertThat(api.as(user).get("/api/v1/tree").<List<?>>json("$.edges")).hasSize(1);
    }

    @Test
    void createWithAnIdOfTheOtherKindIsAnIdConflict() {
        var user = users.create();
        var branch = branch(user, "red");
        var node = node(user, branch, "").expect(201).<String>json("$.id");

        post(user, "/api/v1/nodes", "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"x\"}".formatted(branch, branch))
                .expectProblem(409, "id_conflict");
        post(user, "/api/v1/groups", "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"x\"}".formatted(node, branch))
                .expectProblem(409, "id_conflict");
    }

    @Test
    void nodeCreateRetryStaysIdempotentAfterAPredecessorWasDeleted() {
        var user = users.create();
        var group = group(user, branch(user, "red"));
        var predecessor = node(user, group, "").expect(201).<String>json("$.id");
        var id = UUID.randomUUID().toString();
        var body = "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"x\",\"predecessorIds\":[\"%s\"]}"
                .formatted(id, group, predecessor);
        post(user, "/api/v1/nodes", body).expect(201);
        api.as(user).send(HttpMethod.POST, "/api/v1/edges",
                "{\"predecessorId\":\"%s\",\"successorId\":\"%s\"}".formatted(group, id)).expect(201);
        api.as(user).delete("/api/v1/edges/%s/%s".formatted(predecessor, id)).expect(204);
        post(user, "/api/v1/items:delete", "{\"ids\":[\"%s\"]}".formatted(predecessor)).expect(204);

        post(user, "/api/v1/nodes", body).expect(200);
    }

    @Test
    void idListsAboveTheContractLimitAre400() {
        var user = users.create();
        var ids = IntStream.range(0, 501).mapToObj(i -> "\"" + UUID.randomUUID() + "\"").collect(Collectors.joining(","));
        var group = group(user, branch(user, "red"));

        post(user, "/api/v1/items:delete", "{\"ids\":[" + ids + "]}").expectProblem(400, "validation");
        post(user, "/api/v1/nodes", "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"x\",\"predecessorIds\":[%s]}"
                .formatted(UUID.randomUUID(), group, ids.substring(0, ids.indexOf(',', 51 * 40)))).expectProblem(400, "validation");
    }

    @Test
    void titleBoundaryIs20CharactersForGroupsAndNodes() {
        var user = users.create();
        var branch = branch(user, "red");
        var group = group(user, branch);
        var node = UUID.randomUUID().toString();
        node(user, group, "").expect(201);
        post(user, "/api/v1/nodes", "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"x\"}".formatted(node, group)).expect(201);
        var cyrillic20 = "Я".repeat(20);
        var emoji10 = "\uD83D\uDE00".repeat(10); // 20 UTF-16 units, 10 code points
        for (var ok : List.of("a".repeat(20), cyrillic20, emoji10)) {
            post(user, "/api/v1/groups", "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"%s\"}"
                    .formatted(UUID.randomUUID(), branch, ok)).expect(201);
            post(user, "/api/v1/nodes", "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"%s\"}"
                    .formatted(UUID.randomUUID(), group, ok)).expect(201);
            api.as(user).patch("/api/v1/groups/" + group, "{\"title\":\"%s\"}".formatted(ok)).expect(200);
            api.as(user).patch("/api/v1/nodes/" + node, "{\"title\":\"%s\"}".formatted(ok)).expect(200);
        }
        for (var tooLong : List.of("a".repeat(21), "Я".repeat(21), "\uD83D\uDE00".repeat(11))) {
            post(user, "/api/v1/groups", "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"%s\"}"
                    .formatted(UUID.randomUUID(), branch, tooLong)).expectProblem(400, "validation");
            post(user, "/api/v1/nodes", "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"%s\"}"
                    .formatted(UUID.randomUUID(), group, tooLong)).expectProblem(400, "validation");
            api.as(user).patch("/api/v1/groups/" + group, "{\"title\":\"%s\"}".formatted(tooLong)).expectProblem(400, "validation");
            api.as(user).patch("/api/v1/nodes/" + node, "{\"title\":\"%s\"}".formatted(tooLong)).expectProblem(400, "validation");
        }
    }

    @Test
    void invalidGroupInputIs400() {
        var user = users.create();
        var root = rootId(user);
        var branch = branch(user, "red");
        String[] bodies = {
                "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"x\"}".formatted(UUID.randomUUID(), root),
                "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"x\",\"color\":\"mauve\"}".formatted(UUID.randomUUID(), root),
                "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"x\",\"color\":\"red\"}".formatted(UUID.randomUUID(), branch),
                "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"  \"}".formatted(UUID.randomUUID(), branch),
        };
        for (var body : bodies) {
            post(user, "/api/v1/groups", body).expectProblem(400, "validation");
        }
    }

    @Test
    void parentMustBeAGroup() {
        var user = users.create();
        var node = node(user, branch(user, "red"), "").expect(201).<String>json("$.id");

        node(user, node, "").expectNotFound();
        post(user, "/api/v1/groups", "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"x\"}"
                .formatted(UUID.randomUUID(), node)).expectNotFound();
    }

    @Test
    void groupPatchIsPartialAndBranchColourChangesEverythingBelow() {
        var user = users.create();
        var branch = branch(user, "red");
        var group = group(user, branch);

        var renamed = api.as(user).patch("/api/v1/groups/" + branch, "{\"title\":\"Fitness\"}").expect(200);
        assertThat(renamed.<String>json("$.color")).isEqualTo("red");
        assertThat(renamed.<Integer>json("$.version")).isEqualTo(1);
        api.as(user).patch("/api/v1/groups/" + branch, "{\"color\":\"pink\"}").expect(200);

        var tree = api.as(user).get("/api/v1/tree");
        assertThat(first(tree, group, "effectiveColor")).isEqualTo("pink");
        assertThat(first(tree, branch, "title")).isEqualTo("Fitness");
        api.as(user).patch("/api/v1/groups/" + group, "{\"color\":\"blue\"}").expectProblem(400, "validation");
        api.as(user).patch("/api/v1/groups/" + branch, "{}").expectProblem(400, "validation");
        api.as(user).patch("/api/v1/groups/" + rootId(user), "{\"title\":\"x\"}").expectProblem(400, "validation");
    }

    @Test
    void nodePatchReplacesAsAWholeAndDetectsVersionConflicts() {
        var user = users.create();
        var created = node(user, branch(user, "red"), ",\"deadline\":\"2030-01-02\",\"details\":\"notes\"").expect(201);
        var id = created.<String>json("$.id");

        var patched = api.as(user).patch("/api/v1/nodes/" + id, "{\"title\":\"2 dan\",\"version\":0}").expect(200);

        assertThat(patched.<String>json("$.title")).isEqualTo("2 dan");
        assertThat(patched.<Object>json("$.deadline")).isNull();
        assertThat(patched.<Object>json("$.details")).isNull();
        assertThat(patched.<Integer>json("$.version")).isEqualTo(1);
        api.as(user).patch("/api/v1/nodes/" + id, "{\"title\":\"x\",\"version\":0}").expectProblem(409, "version_conflict");
        assertThat(first(api.as(user).get("/api/v1/tree"), id, "title"))
                .isEqualTo("2 dan");
        api.as(user).patch("/api/v1/nodes/" + id, "{\"title\":\"3 dan\",\"version\":1}").expect(200);
    }

    @Test
    void statusDateOnANotStartedNodeIsInvalid() {
        var user = users.create();
        var id = node(user, branch(user, "red"), "").expect(201).<String>json("$.id");

        api.as(user).patch("/api/v1/nodes/" + id, "{\"title\":\"x\",\"startedOn\":\"2026-01-01\"}")
                .expectProblem(409, "invalid_date");
    }

    @Test
    void kindsDoNotMix() {
        var user = users.create();
        var branch = branch(user, "red");
        var node = node(user, branch, "").expect(201).<String>json("$.id");

        api.as(user).patch("/api/v1/groups/" + node, "{\"title\":\"x\"}").expectNotFound();
        api.as(user).patch("/api/v1/nodes/" + branch, "{\"title\":\"x\"}").expectNotFound();
    }

    @Test
    void userCannotSeeOrChangeAnotherUsersItems() {
        var f = users.two();
        var branch = branch(f.a(), "red");
        var node = node(f.a(), branch, "").expect(201).<String>json("$.id");
        var tree = api.as(f.b()).get("/api/v1/tree").expect(200);

        assertThat(tree.<List<?>>json("$.items")).hasSize(1);
        assertThat(tree.<List<?>>json("$.edges")).isEmpty();
        assertThat(tree.<String>json("$.items[0].id")).isNotEqualTo(rootId(f.a()));
        post(f.b(), "/api/v1/groups", "{\"id\":\"%s\",\"parentId\":\"%s\",\"title\":\"x\"}"
                .formatted(UUID.randomUUID(), branch)).expectNotFound();
        node(f.b(), branch, "").expectNotFound();
        api.as(f.b()).patch("/api/v1/groups/" + branch, "{\"title\":\"x\"}").expectNotFound();
        api.as(f.b()).patch("/api/v1/nodes/" + node, "{\"title\":\"x\"}").expectNotFound();
        assertThat(first(api.as(f.a()).get("/api/v1/tree"), node, "title"))
                .isEqualTo("1 dan");
    }

    @Test
    void anonymousIs401() {
        api.get("/api/v1/tree").expectProblem(401, "unauthorized");
    }

    // Raw SQL on purpose: the rows are ones the entities and the domain refuse to build; the test asserts the schema constraints.
    @Test
    void schemaRejectsSubtypeRowsOnTheWrongKindAndInconsistentNodes() {
        var user = users.create();
        var root = UUID.fromString(rootId(user));
        var group = UUID.randomUUID();
        var node = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO tree_item (id, user_id, created_at, kind, parent_id, title, version)
                VALUES (?, ?, now(), 'GROUP', ?, 'g', 0)""", group, user.id(), root);
        jdbc.update("""
                INSERT INTO tree_item (id, user_id, created_at, kind, parent_id, title, version)
                VALUES (?, ?, now(), 'NODE', ?, 'n', 0)""", node, user.id(), group);

        // a node row on a group, a branch row on a node
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO tree_node (item_id, user_id, status) VALUES (?, ?, 'ACTIVE')", group, user.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO tree_branch (item_id, user_id, color) VALUES (?, ?, 'red')", node, user.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
        // a subtype row of another user than its item
        var other = users.create();
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO tree_node (item_id, user_id, status) VALUES (?, ?, 'NOT_STARTED')", node, other.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO tree_branch (item_id, user_id, color) VALUES (?, ?, 'red')", group, other.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
        // closed without a date, active without a start date
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO tree_node (item_id, user_id, status, started_on) VALUES (?, ?, 'DONE', current_date)",
                node, user.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update(
                "INSERT INTO tree_node (item_id, user_id, status) VALUES (?, ?, 'ACTIVE')", node, user.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
        // a second root, a node without a parent
        assertThatThrownBy(() -> jdbc.update("""
                INSERT INTO tree_item (id, user_id, created_at, kind, title, version)
                VALUES (?, ?, now(), 'GROUP', 'second root', 0)""", UUID.randomUUID(), user.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
        assertThatThrownBy(() -> jdbc.update("""
                INSERT INTO tree_item (id, user_id, created_at, kind, title, version)
                VALUES (?, ?, now(), 'NODE', 'orphan', 0)""", UUID.randomUUID(), user.id()))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
