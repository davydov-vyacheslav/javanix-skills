# Database restore

Skills has no backup job and no restore procedure of its own. The database `skills` lives in the portal's CloudNativePG cluster (`postgres`, namespace `persistence`), and backups and restores of that cluster are the portal's (`docs/infra-contract.md` section 2). This runbook says what to ask of the portal's restore and how to check the result from the skills side.

Limits, true everywhere: one node, one app replica, no HA, downtime during a restore. As of 2026-12-03 the portal's `postgres` chart configures no backup and the portal repo has no restore document (its `TODO.md` lists the CNPG backup alerts as open): until it does, there is nothing to restore from, and the node's volume is the only copy. The recovery point and whether point-in-time recovery exists are the portal's to state; skills promises neither. The data is personal (goals, deadlines, notes in `tree_node.details`, the IdP login and avatar URL in `credentials`) and the session table holds the IdP ID token of signed-in users: whoever holds a backup can read it, and a restored `spring_session` may revive old sessions.

## 1. Restore (portal side)

Follow the portal's CNPG restore procedure (a recovery into a new cluster or database from the cluster's backup, defined in the portal repo, `infrastructure/`; open: not written). Constraints skills puts on it:

- The target is database `skills` owned by role `skills`, schema `public`; the role password is the one in Secret `pg-skills` (and `skills-db`).
- Stop the app first so nothing writes during the restore and Flyway does not run on an empty database: `kubectl -n skills scale deploy/skills --replicas=0` (Helm does not revert it until the next `helm upgrade`). Check that no pod remains: `kubectl -n skills get pods -l app.kubernetes.io/instance=skills`.
- The app image must be the same version as the one that wrote the data, or newer (migrations only go forward; Flyway refuses a database that holds a migration the code does not know).
- Until the first real deploy the database may simply be dropped and recreated instead (`DROP DATABASE skills WITH (FORCE)` and `CREATE DATABASE skills OWNER skills` as `postgres`: `kubectl -n persistence exec postgres-1 -- psql -U postgres`). After it, never.

## 2. Compare row counts with the source

Run the same query on the source (or, after a real loss, compare with the counts recorded before) and on the restored database; the outputs must be identical. The counts are exact and include `flyway_schema_history` and the session tables.

```sh
cat > counts.sql <<'SQL'
SELECT tablename, (xpath('/row/n/text()', query_to_xml(format('select count(*) as n from %I.%I', schemaname, tablename), false, true, '')))[1]::text AS rows
FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;
SQL
kubectl -n persistence exec -i postgres-1 -- psql -U postgres -d skills -tA -F ' ' -f - < counts.sql > counts-restored.txt
```

Expected: one line per table, at least `credentials`, `flyway_schema_history`, `spring_session`, `spring_session_attributes`, `tree_branch`, `tree_edge`, `tree_item`, `tree_node`, `user_settings`, `users` (and later tables). `diff` against the counts of the source prints nothing. Anything written after the backup is expected to be missing; with the app stopped, a fresh backup taken right before a planned restore shows no difference. Delete `counts.sql` and `counts-*.txt` afterwards.

Tree checklist, on top of the counts (the tree tables are tied by composite foreign keys, so a partial restore fails loudly, but check anyway). The first query must return `0`; the other two lists must be identical to the source:

```sh
kubectl -n persistence exec -i postgres-1 -- psql -U postgres -d skills -tA <<'SQL'
-- every user has exactly one root (an item without a parent)
SELECT count(*) FROM users u WHERE (SELECT count(*) FROM tree_item i WHERE i.user_id = u.id AND i.parent_id IS NULL) <> 1;
-- tree size per user
SELECT user_id, count(*) FROM tree_item GROUP BY user_id ORDER BY user_id;
SELECT user_id, count(*) FROM tree_edge GROUP BY user_id ORDER BY user_id;
SQL
```

## 3. Start the app and check

Scale the app back (`--replicas=1`, or run `helm upgrade` again), then:

```sh
kubectl -n skills rollout status deploy/skills --timeout=180s
kubectl -n skills logs deploy/skills | grep -i flyway | cut -c1-300
curl -s -o /dev/null -w '%{http_code}\n' https://<host>/api/v1/me
curl -s -o /dev/null -w '%{http_code}\n' https://<host>/oauth2/authorization/idp
```

Expected: `deployment "skills" successfully rolled out`; Flyway `Successfully validated <n> migration` and `Schema "public" is up to date. No migration necessary.`; `401` without a session; `302` to the IdP. A Flyway validation error means the image is older than the data (deploy the newer version).

Then in a browser on the public host, sign in through the IdP as an existing user: the tree (branches, groups, nodes with their statuses and dependencies) and the settings of that user are there, and a node can be moved to its next status. Only this check proves the sign-in and the restored data together; it is part of the restore.

## 4. Rollback of a restore

The restore is the portal's, so is its rollback (keep the replaced database until the check passes: the portal's procedure decides how). If the check fails, stop the app again and restore the previous state the same way; do not run the app against a half-restored database.

## 5. Major version upgrade

A PostgreSQL major upgrade is the portal's operation on the cluster. After it, run section 2 against the counts taken before and section 3.
