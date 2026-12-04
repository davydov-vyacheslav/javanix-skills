package com.javanix.skill.tree;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.TestUsers.TestUser;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpMethod;

/** Builders for tree tests over the HTTP API; ids are the client UUIDs of the contract. */
record TreeKit(Api api) {

    String rootId(TestUser user) {
        return api.as(user).get("/api/v1/tree").expect(200).<List<String>>json("$.items[?(@.parentId == null)].id").get(0);
    }

    /** A branch with a group under it: the parent for nodes. */
    String group(TestUser user) {
        var branch = UUID.randomUUID().toString();
        api.as(user).send(HttpMethod.POST, "/api/v1/groups", """
                {"id":"%s","parentId":"%s","title":"Sport","color":"red"}""".formatted(branch, rootId(user))).expect(201);
        var group = UUID.randomUUID().toString();
        api.as(user).send(HttpMethod.POST, "/api/v1/groups", """
                {"id":"%s","parentId":"%s","title":"Aikido"}""".formatted(group, branch)).expect(201);
        return group;
    }

    Api.Res createNode(TestUser user, String parent, String... predecessors) {
        var id = UUID.randomUUID().toString();
        var ids = String.join("\",\"", predecessors);
        return api.as(user).send(HttpMethod.POST, "/api/v1/nodes", """
                {"id":"%s","parentId":"%s","title":"1 dan","predecessorIds":["%s"]}"""
                .formatted(id, parent, ids).replace("[\"\"]", "[]"));
    }

    String node(TestUser user, String parent, String... predecessors) {
        return createNode(user, parent, predecessors).expect(201).json("$.id");
    }

    Api.Res transition(TestUser user, String node, String to, String date) {
        var body = date == null ? "{\"to\":\"%s\"}".formatted(to) : "{\"to\":\"%s\",\"date\":\"%s\"}".formatted(to, date);
        return api.as(user).send(HttpMethod.POST, "/api/v1/nodes/%s/transitions".formatted(node), body);
    }

    String done(TestUser user, String parent, String... predecessors) {
        var id = node(user, parent, predecessors);
        transition(user, id, "active", null).expect(200);
        transition(user, id, "done", null).expect(200);
        return id;
    }

    Api.Res edge(TestUser user, String predecessor, String successor) {
        return api.as(user).send(HttpMethod.POST, "/api/v1/edges",
                "{\"predecessorId\":\"%s\",\"successorId\":\"%s\"}".formatted(predecessor, successor));
    }

    Api.Res removeEdge(TestUser user, String predecessor, String successor) {
        return api.as(user).delete("/api/v1/edges/%s/%s".formatted(predecessor, successor));
    }

    List<String> predecessorsOf(TestUser user, String node) {
        return api.as(user).get("/api/v1/tree").json("$.edges[?(@.successorId == '%s')].predecessorId".formatted(node));
    }
}
