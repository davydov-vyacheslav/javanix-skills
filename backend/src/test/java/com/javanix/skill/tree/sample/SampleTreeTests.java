package com.javanix.skill.tree.sample;

import static org.assertj.core.api.Assertions.assertThat;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.skill.testkit.TestUsers;
import com.javanix.skill.testkit.TestUsers.TestUser;
import com.javanix.skill.tree.edge.EdgeRepository;
import com.javanix.skill.tree.item.ItemRepository;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;

@IntegrationTest
class SampleTreeTests {

    @Autowired Api api;
    @Autowired TestUsers users;
    @Autowired ItemRepository itemRepository;
    @Autowired EdgeRepository edgeRepository;
    @Autowired Clock clock;

    private Api.Res tree(TestUser user) {
        return api.as(user).get("/api/v1/tree").expect(200);
    }

    private static List<Map<String, Object>> items(Api.Res tree) {
        return tree.json("$.items");
    }

    /** Every edge rule of CLAUDE.md, re-checked on the tree as the API returns it. */
    private static void assertInvariants(Api.Res tree) {
        var byId = new HashMap<String, Map<String, Object>>();
        items(tree).forEach(i -> byId.put((String) i.get("id"), i));
        var incoming = new HashMap<String, Integer>();
        List<Map<String, String>> edges = tree.json("$.edges");
        for (var e : edges) {
            var from = byId.get(e.get("predecessorId"));
            var to = byId.get(e.get("successorId"));
            incoming.merge(e.get("successorId"), 1, Integer::sum);
            assertThat(to.get("kind")).isEqualTo("node");
            assertThat(from.get("status")).as("archived has no successors").isNotEqualTo("archived");
            if (!"not_started".equals(to.get("status")) && "node".equals(from.get("kind"))) {
                assertThat(from.get("status")).as("started node needs done predecessors").isEqualTo("done");
            }
        }
        for (var item : byId.values()) {
            if ("node".equals(item.get("kind"))) {
                assertThat(incoming.get((String) item.get("id"))).as("path to the root").isNotNull();
                assertThat(byId).containsKey((String) item.get("parentId"));
            }
        }
        assertThat(items(tree).stream().filter(i -> i.get("parentId") == null)).hasSize(1);
    }

    @ParameterizedTest
    @ValueSource(strings = {"en", "ru", "uk"})
    void sampleIsEnglishAndSatisfiesEveryInvariantWhateverTheSignUpLanguage(String locale) {
        var user = users.createWithSample("UTC", locale);

        var tree = tree(user);

        assertInvariants(tree);
        assertThat(tree.<List<String>>json("$.items[*].title")).allSatisfy(t -> assertThat(t.length()).isBetween(1, 20));
        assertThat(tree.<List<String>>json("$.items[*].title")).contains("Root", "Sport", "Aikido", "Diction");
        var statuses = new HashSet<>(tree.<List<String>>json("$.items[?(@.kind == 'node')].status"));
        assertThat(statuses).containsExactlyInAnyOrder("not_started", "active", "done", "archived");
        var branches = tree.<List<String>>json("$.items[?(@.color != null)].color");
        assertThat(branches).hasSize(4).doesNotHaveDuplicates();
        assertThat(tree.<List<String>>json("$.items[?(@.kind == 'node' && @.status == 'archived')].id")).hasSize(1);
    }

    @Test
    void datesAreRelativeToTheSignUpDayInTheUsersZone() {
        var user = users.createWithSample("UTC", "en");
        var today = LocalDate.now(clock.withZone(ZoneId.of("UTC")));

        var tree = tree(user);

        var started = tree.<List<String>>json("$.items[?(@.status != 'not_started' && @.kind == 'node')].startedOn");
        assertThat(started).allSatisfy(d -> assertThat(LocalDate.parse(d)).isBeforeOrEqualTo(today));
        assertThat(started.stream().map(LocalDate::parse)).anyMatch(d -> d.isBefore(today.minusDays(30)));
        assertThat(tree.<List<String>>json("$.items[?(@.status == 'done')].completedOn")).isNotEmpty();
    }

    @Test
    void sampleItemsAreOrdinaryUserDataAndAreOwnedByTheirUserOnly() {
        var f = users.two();
        var sampleUser = users.createWithSample("UTC", "en");
        var sport = tree(sampleUser).<List<String>>json("$.items[?(@.title == 'Sport')].id").get(0);

        api.as(f.a()).send(HttpMethod.POST, "/api/v1/items:delete",
                "{\"ids\":[\"%s\"],\"recursive\":true}".formatted(sport)).expectNotFound();
        api.as(sampleUser).send(HttpMethod.POST, "/api/v1/items:delete",
                "{\"ids\":[\"%s\"],\"recursive\":true}".formatted(sport)).expect(204);

        assertInvariants(tree(sampleUser));
        assertThat(tree(sampleUser).<List<String>>json("$.items[*].title")).doesNotContain("Sport", "Aikido")
                .contains("Soft skills");
        assertThat(items(tree(f.a()))).hasSize(1);
    }

    @Test
    void deletingTheAccountRemovesTheTreeRowsAndKeepsOtherUsers() {
        var gone = users.createWithSample("UTC", "en");
        var stays = users.createWithSample("UTC", "en");
        var staysCount = items(tree(stays)).size();
        assertThat(storedItems(gone)).isPositive();
        assertThat(storedEdges(gone)).isPositive();

        api.as(gone).delete("/api/v1/me").expect(204);

        assertThat(storedItems(gone)).isZero();
        assertThat(storedEdges(gone)).isZero();
        assertThat(items(tree(stays))).hasSize(staysCount);
    }

    private int storedItems(TestUser user) {
        return itemRepository.findByUserIdOrderByCreatedAtAscIdAsc(user.id()).size();
    }

    private int storedEdges(TestUser user) {
        return edgeRepository.findByUserId(user.id()).size();
    }
}
