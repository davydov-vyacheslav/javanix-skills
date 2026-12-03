#!/bin/sh
# Image smoke test: run the built image against a throwaway Postgres with dummy IdP settings and check what the unit
# tests cannot see (AOT and jlink problems): the management server and its endpoints, the OIDC registration, the
# module list of the jlink runtime on a request path.
# Usage: deploy/ci/image-smoke.sh <image>      (needs docker and curl; ports are chosen by docker, nothing fixed)
# MANAGEMENT_SERVER_PORT=8081 is set as the chart does (extraPorts): AOT compiled the management chain in, but the port
# itself is a runtime value, and without it the app fails at startup ("'port' must not be null").
# Not covered: sign-in, tree mutation, export and delete-account need a session from the real IdP; the k3d rehearsal
# and the measurement load (tasks C5, M4) exercise them.
set -eu
image=${1:?usage: image-smoke.sh <image>}
suffix=$$
net=skills-smoke-$suffix
pg=skills-smoke-pg-$suffix
app=skills-smoke-app-$suffix
issuer=http://idp.invalid

cleanup() {
  status=$?
  if [ "$status" -ne 0 ]; then
    echo "--- app log (last 80 lines) ---" >&2
    docker logs --tail 80 "$app" >&2 2>&1 || true
  fi
  docker rm -f "$app" "$pg" >/dev/null 2>&1 || true
  docker network rm "$net" >/dev/null 2>&1 || true
  exit "$status"
}
trap cleanup EXIT

fail() { echo "FAIL: $*" >&2; exit 1; }

docker network create "$net" >/dev/null
docker run -d --name "$pg" --network "$net" -e POSTGRES_DB=skills -e POSTGRES_USER=skills -e POSTGRES_PASSWORD=smoke \
  postgres:17-alpine >/dev/null
i=0
until docker exec "$pg" pg_isready -U skills -d skills >/dev/null 2>&1; do
  i=$((i + 1)); [ "$i" -lt 60 ] || fail "postgres did not become ready"; sleep 1
done

docker run -d --name "$app" --network "$net" -p 127.0.0.1::8080 -p 127.0.0.1::8081 \
  -e SPRING_DATASOURCE_URL=jdbc:postgresql://"$pg":5432/skills \
  -e MANAGEMENT_SERVER_PORT=8081 \
  -e SPRING_DATASOURCE_USERNAME=skills -e SPRING_DATASOURCE_PASSWORD=smoke \
  -e SKILLS_AUTH_IDP_ISSUER="$issuer" -e SKILLS_AUTH_IDP_CLIENT_ID=skills -e SKILLS_AUTH_IDP_CLIENT_SECRET=dummy \
  "$image" >/dev/null

port() { docker port "$app" "$1/tcp" | head -n1 | sed 's/.*://'; }
web=http://127.0.0.1:$(port 8080)
mgmt=http://127.0.0.1:$(port 8081)

i=0
until [ "$(curl -s -o /dev/null -w '%{http_code}' "$mgmt/actuator/health/readiness" || true)" = 200 ]; do
  i=$((i + 1)); [ "$i" -lt 90 ] || fail "readiness did not reach 200 on 8081 in 90 s"
  [ "$(docker inspect -f '{{.State.Running}}' "$app")" = true ] || fail "the container exited"
  sleep 1
done

code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
expect() { # expect <code> <description> <curl args...>
  want=$1; what=$2; shift 2
  got=$(code "$@" || true)
  [ "$got" = "$want" ] || fail "$what: expected $want, got $got"
  echo "ok: $what ($got)"
}

curl -s "$mgmt/actuator/health/readiness" | grep -q '"status":"UP"' || fail "readiness body is not UP"
echo "ok: readiness UP on 8081"
expect 200 "liveness on 8081" "$mgmt/actuator/health/liveness"
expect 200 "/actuator/prometheus on 8081" "$mgmt/actuator/prometheus"
expect 404 "/actuator/health not on 8080" "$web/actuator/health"
expect 200 "GET /api/v1/info" "$web/api/v1/info"
expect 401 "GET /api/v1/me without a session" "$web/api/v1/me"
expect 200 "GET / serves the frontend" "$web/"

location=$(curl -s -o /dev/null -w '%{redirect_url}' "$web/oauth2/authorization/idp" || true)
case $location in
  "$issuer"/oauth2/authorize?*code_challenge_method=S256*) echo "ok: /oauth2/authorization/idp redirects to the issuer with PKCE" ;;
  *) fail "/oauth2/authorization/idp: unexpected redirect '$location'" ;;
esac
echo "image smoke passed"
