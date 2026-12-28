# Builds an archive with the collector and its own Java runtime. Run from the repository root:
#   ./gradlew :collector-linux:installDist
#   docker build --platform linux/amd64 -f deploy/linux/bundle.Dockerfile --output build/bundle .
FROM eclipse-temurin:25-jdk@sha256:a3004be8af9de358fb952d3535a3c3475d16d32430b9dff29f91a6fb8f9c8677 AS bundle

RUN jlink --add-modules java.base,java.logging,java.net.http \
    --strip-debug --no-header-files --no-man-pages --output /bundle/collector-linux/jre

COPY collector-linux/build/install/collector-linux/ /bundle/collector-linux/
RUN tar --owner=root:0 --group=root:0 -czf /collector-linux.tar.gz -C /bundle collector-linux

FROM scratch
COPY --from=bundle /collector-linux.tar.gz /
