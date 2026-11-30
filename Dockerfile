# qa-core-review in a container, for projects without Node (SPEC.md Section 15.3).
# Image: ghcr.io/sprintsynergyio/qa-core-review. CI builds and runs it; only the release
# workflow pushes it, on a version tag.
#
#   docker build -t qa-core-review .
#   docker run --rm -v "$PWD:/src" qa-core-review review
#
# The base image is pinned by digest (node:22-bookworm-slim, multi-arch index, 2026-11-24).
# To move to a newer one, take the digest from `docker buildx imagetools inspect node:22-bookworm-slim`.
ARG NODE_IMAGE=node:22-bookworm-slim@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb

# Build stage: compile and pack, exactly like the npm package.
FROM ${NODE_IMAGE} AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY tsconfig.json tsconfig.build.json README.md CHANGELOG.md LICENSE ./
COPY src ./src
COPY grammars ./grammars
COPY ui ./ui
COPY schemas ./schemas
COPY templates ./templates
COPY skill ./skill
RUN npm run build && mkdir /out && npm pack --ignore-scripts --pack-destination /out

# Runtime stage: Node, git (for --diff) and the packed tool, run by a user that is not root.
FROM ${NODE_IMAGE}
LABEL org.opencontainers.image.title="qa-core-review" \
      org.opencontainers.image.description="Review AI-written tests before merge, in any language." \
      org.opencontainers.image.source="https://github.com/sprintsynergyio/qa-core-review" \
      org.opencontainers.image.url="https://github.com/sprintsynergyio/qa-core-review" \
      org.opencontainers.image.licenses="MIT" \
      org.opencontainers.image.vendor="SprintSynergy"
RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/*
# The project is mounted at /src and is usually owned by a different user than the one in the
# container, so git would refuse to read it ("dubious ownership"). Trust /src only, system wide,
# so it holds for any --user. The tool only reads the repo, with core.fsmonitor turned off.
RUN git config --system --add safe.directory /src
COPY --from=build /out/ /tmp/pack/
RUN npm install --global --ignore-scripts --no-audit --no-fund /tmp/pack/qa-core-review-*.tgz \
 && rm -rf /tmp/pack \
 && npm cache clean --force
# The node user (uid 1000) comes with the base image.
USER node
WORKDIR /src
ENTRYPOINT ["qa-core-review"]
CMD ["review"]
