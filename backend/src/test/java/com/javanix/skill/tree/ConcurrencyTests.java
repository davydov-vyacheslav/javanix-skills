package com.javanix.skill.tree;

import static org.assertj.core.api.Assertions.assertThat;

import com.javanix.portal.testkit.Api;
import com.javanix.skill.testkit.IntegrationTest;
import com.javanix.skill.testkit.TestUsers;
import com.javanix.skill.testkit.TestUsers.TestUser;
import com.javanix.skill.tree.item.ItemEntity;
import com.javanix.skill.tree.item.ItemRepository;
import jakarta.persistence.EntityManager;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Races made deterministic: an open transaction holds a row or an uncommitted insert, the request blocks on it (we
 * wait until Postgres reports the lock wait), then the transaction commits and the request meets the changed state.
 */
@IntegrationTest
class ConcurrencyTests {

    @Autowired Api api;
    @Autowired TestUsers users;
    @Autowired JdbcTemplate jdbc;
    @Autowired ItemRepository items;
    @Autowired EntityManager entityManager;
    @Autowired PlatformTransactionManager transactions;

    private void awaitLockWait() throws InterruptedException {
        awaitLockWaits(1);
    }

    private void awaitLockWaits(int count) throws InterruptedException {
        var deadline = System.nanoTime() + Duration.ofSeconds(20).toNanos();
        // pg_stat_activity is a Postgres system view, JPA cannot reach it
        while (jdbc.queryForObject("SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock'",
                Integer.class) < count) {
            assertThat(System.nanoTime()).as("request never blocked").isLessThan(deadline);
            Thread.sleep(20);
        }
    }

    @Test
    void concurrentCreateWithTheSameIdIsAnIdConflictNotAServerError() {
        var user = users.create();
        var root = new TreeKit(api).rootId(user);
        var id = UUID.randomUUID();
        var request = new CompletableFuture<Api.Res>();

        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            var parent = items.findByIdAndUserId(UUID.fromString(root), user.id()).orElseThrow();
            items.saveAndFlush(ItemEntity.group(id, user.id(), parent, "Sport", "red", Instant.now()));
            CompletableFuture.supplyAsync(() -> api.as(user).send(HttpMethod.POST, "/api/v1/groups", """
                    {"id":"%s","parentId":"%s","title":"Sport","color":"red"}""".formatted(id, root)))
                    .thenAccept(request::complete);
            try {
                awaitLockWait();
            } catch (InterruptedException e) {
                throw new IllegalStateException(e);
            }
        });

        request.orTimeout(20, TimeUnit.SECONDS).join().expectProblem(409, "id_conflict");
    }

    @Test
    void concurrentChangeOfTheSameItemIsAVersionConflict() {
        var user = users.create();
        var kit = new TreeKit(api);
        var node = kit.node(user, kit.group(user));
        var request = new CompletableFuture<Api.Res>();

        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            // the flushed, uncommitted UPDATE holds the row lock (Hibernate cannot lock this multi-table entity itself)
            var held = entityManager.find(ItemEntity.class, UUID.fromString(node));
            held.updateNode("theirs", held.getDeadline(), held.getDetails(), null, null, null, null, LocalDate.now());
            entityManager.flush();
            CompletableFuture.supplyAsync(() -> api.as(user).patch("/api/v1/nodes/" + node, "{\"title\":\"mine\"}"))
                    .thenAccept(request::complete);
            try {
                awaitLockWait();
            } catch (InterruptedException e) {
                throw new IllegalStateException(e);
            }
        });

        request.orTimeout(20, TimeUnit.SECONDS).join().expectProblem(409, "version_conflict");
        assertThat(items.findByIdAndUserId(UUID.fromString(node), user.id()).orElseThrow().getTitle())
                .isEqualTo("theirs");
    }

    /** Two mutations of one user while another transaction holds the tree lock; both wait, then run one after the other. */
    private List<Api.Res> raceBehindTheTreeLock(TestUser user, Supplier<Api.Res> first, Supplier<Api.Res> second) {
        var one = new CompletableFuture<Api.Res>();
        var two = new CompletableFuture<Api.Res>();
        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            items.lockRoot(user.id());
            CompletableFuture.supplyAsync(first).thenAccept(one::complete);
            CompletableFuture.supplyAsync(second).thenAccept(two::complete);
            try {
                awaitLockWaits(2);
            } catch (InterruptedException e) {
                throw new IllegalStateException(e);
            }
        });
        return List.of(one.orTimeout(20, TimeUnit.SECONDS).join(), two.orTimeout(20, TimeUnit.SECONDS).join());
    }

    @Test
    void opposingEdgesRacingCannotBothBeCreated() {
        var user = users.create();
        var kit = new TreeKit(api);
        var group = kit.group(user);
        var a = kit.node(user, group);
        var b = kit.node(user, group);

        var results = raceBehindTheTreeLock(user, () -> kit.edge(user, a, b), () -> kit.edge(user, b, a));

        assertThat(results.stream().map(r -> r.raw().getStatus())).containsExactlyInAnyOrder(201, 409);
        results.stream().filter(r -> r.raw().getStatus() == 409).forEach(r -> r.expectProblem(409, "would_create_cycle"));
    }

    @Test
    void removingTwoIncomingEdgesRacingNeverOrphansTheNode() {
        var user = users.create();
        var kit = new TreeKit(api);
        var group = kit.group(user);
        var a = kit.node(user, group);
        var node = kit.node(user, group, a);
        kit.edge(user, group, node).expect(201);

        var results = raceBehindTheTreeLock(user, () -> kit.removeEdge(user, group, node),
                () -> kit.removeEdge(user, a, node));

        // either order is fine: a task edge removed last re-adds the entry edge (204), the entry edge removed last stays (409)
        assertThat(results.stream().map(r -> r.raw().getStatus())).contains(204).isSubsetOf(204, 409);
        assertThat(kit.predecessorsOf(user, node)).hasSize(1);
    }
}
