# syntax=docker/dockerfile:1
FROM node:24-alpine AS frontend-build
WORKDIR /app
COPY api/ api/
COPY frontend/ frontend/
WORKDIR /app/frontend
# .npmrc (legacy-peer-deps) is read from frontend/
RUN --mount=type=cache,target=/root/.npm npm ci
ARG APP_VERSION=dev
RUN VITE_APP_VERSION=$APP_VERSION npm run build

FROM gradle:9.9.1-jdk25 AS backend-build
WORKDIR /src
COPY backend/ backend/
COPY api/ api/
COPY --from=frontend-build /app/frontend/dist /frontend-dist
WORKDIR /src/backend
ARG APP_VERSION=dev
ARG GIT_SHA=unknown
# the wrapper pins the Gradle version; the image only supplies JDK 25
RUN --mount=type=cache,target=/root/.gradle \
    ./gradlew bootJar -PfrontendDist=/frontend-dist -PappVersion=$APP_VERSION -PgitSha=$GIT_SHA --no-daemon

FROM eclipse-temurin:25-jre
ARG APP_VERSION=dev
ARG GIT_SHA=unknown
# "created" is added by docker/metadata-action in CI
LABEL org.opencontainers.image.version=$APP_VERSION \
      org.opencontainers.image.revision=$GIT_SHA
# numeric uid: the chart sets runAsNonRoot, which the kubelet can only verify for a number
RUN groupadd --system --gid 10001 skill && useradd --system --uid 10001 --gid skill --no-create-home skill
WORKDIR /app
COPY --from=backend-build /src/backend/build/libs/skill.jar /app/skill.jar
USER 10001
# heap = 75% of the container memory limit (JVM default is 25%)
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
EXPOSE 8080 8081
ENTRYPOINT ["java", "-jar", "/app/skill.jar"]
