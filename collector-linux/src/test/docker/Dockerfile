FROM eclipse-temurin:25-jre@sha256:daac5882d913911e9e6a8636545b89fa774963a97a2f18f57825d288246ff15a

RUN apt-get update \
    && apt-get install -y --no-install-recommends systemd dbus openssh-server cryptsetup-bin dmsetup e2fsprogs \
    && rm -rf /var/lib/apt/lists/*

ENTRYPOINT []
CMD ["/lib/systemd/systemd"]
