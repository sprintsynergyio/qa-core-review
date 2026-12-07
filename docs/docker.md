# Docker image

`ghcr.io/sprintsynergyio/qa-core-review` runs the tool with no Node or other toolchain on your
machine or CI runner. It has Node 22, git (for `--diff`) and the npm package, and it runs as the
`node` user (uid 1000), not as root. Tags: the version (`0.1.0`) and `latest`, for `linux/amd64`
and `linux/arm64`.

## Review a project

Mount the project at `/src`. With no arguments the image runs `review`:

```bash
docker run --rm -v "$PWD:/src" ghcr.io/sprintsynergyio/qa-core-review:0.2.0
docker run --rm -v "$PWD:/src" ghcr.io/sprintsynergyio/qa-core-review:0.2.0 review --diff origin/main
docker run --rm ghcr.io/sprintsynergyio/qa-core-review:0.2.0 --version
```

The image's entry point is `qa-core-review`, so everything after the image name is a command
and its flags, as in `npx qa-core-review ...`. Reports are written to `.qa-core/review/` in the
mounted folder. Exit codes are the tool's own (0 pass, 1 findings at or above `--fail-on`, 2
usage error, 3 internal error).

## File owners

The container user (uid 1000) must be able to write `.qa-core/review/` in the mounted folder.
On most Linux desktops your own uid is 1000, so this just works. Otherwise (CI runners, other
uids), run the container as yourself, which also keeps the report files owned by you:

```bash
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/src" ghcr.io/sprintsynergyio/qa-core-review:0.2.0
```

With Docker Desktop on macOS and Windows, file owners are mapped for you and `--user` is not needed.

## `--diff` and git's safe.directory check

git refuses to read a repository that belongs to another user ("detected dubious ownership"),
and a mounted repo usually belongs to a different uid than the container user. The image trusts
`/src` and nothing else, in the system git config (`git config --system --add safe.directory /src`),
so it holds for any `--user`. The tool only reads the repository and turns off `core.fsmonitor`
for every git call, so no hook or program from the repo runs.

Mount the repository root at `/src` (not a subfolder of it) and make sure the base ref is in
the clone, for example `git fetch origin main` before `--diff origin/main` in CI.

## In CI

```yaml
# GitHub Actions, on a runner with Docker
- uses: actions/checkout@v7
  with:
    fetch-depth: 0
- run: docker run --rm --user "$(id -u):$(id -g)" -v "$PWD:/src" ghcr.io/sprintsynergyio/qa-core-review:0.2.0 review --diff "origin/$GITHUB_BASE_REF" --format json,sarif,markdown
```

## Build it yourself

```bash
docker build -t qa-core-review .
docker run --rm -v "$PWD/example-project:/src" qa-core-review
npm run build && node scripts/docker-smoke.mjs qa-core-review   # the checks CI runs on the image
```

The Dockerfile has two stages, both on `node:22-bookworm-slim` pinned by digest: the first runs
`npm ci`, `npm run build` and `npm pack`, the second installs git and the packed tarball. The
build context is an allow list (`.dockerignore`), so local files such as `.env` or
`node_modules` never reach the image. The release workflow pushes the image to GHCR on a version
tag; CI only builds and runs it.
