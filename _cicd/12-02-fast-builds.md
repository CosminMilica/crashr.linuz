---
title: "Fast builds"
order: 2
level: containers-in-ci
summary: "How the layer cache decides build time, how to order a Dockerfile for it, and how to keep that cache alive on CI runners that start empty."
topics: ["layer cache", "BuildKit", "cache mounts", "multi-stage"]
takeaways:
  - "The first changed layer rebuilds, and so does everything after it; put rarely changing steps on top."
  - "Copy the manifest and install first, then `COPY . .`; keep `.dockerignore` and volatile values out of early layers."
  - "Multi-stage builds give independent targets: `--target test` runs tests, a plain build skips them."
  - "`--mount=type=cache` keeps package downloads between builds, never ships, and must not be required."
  - "A CI runner starts empty, so export and import the cache with `--cache-to mode=max` and `--cache-from`."
---

## The layer cache

An image is a stack of **layers**, one per instruction that changes the filesystem. The builder keeps each layer. On the next build it walks the Dockerfile from the top and reuses a layer if the instruction and its inputs (for `COPY`, the file contents) did not change. **The first step that changed rebuilds, and so does everything after it.**

That one rule decides how long your pipeline waits. Put what changes rarely at the top, what changes on every commit at the bottom.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 232" role="img" aria-label="Two Dockerfiles side by side after a one-line source change. Left, bad order: copy everything, then install dependencies. The copy step changes, so the dependency install and the build re-run. Right, good order: copy only the dependency manifest, install dependencies, then copy the source. Only the last copy and the build re-run; the dependency layers come from cache.">
    <g class="node node--call"><rect x="1" y="6" width="330" height="30" rx="8" /><text x="166" y="21">bad order: COPY . .</text></g>
    <g class="node node--call"><rect x="1" y="44" width="330" height="30" rx="8" /><text x="166" y="59">RUN install deps (rebuilt)</text></g>
    <g class="node node--call"><rect x="1" y="82" width="330" height="30" rx="8" /><text x="166" y="97">RUN build (rebuilt)</text></g>
    <text class="edge-label" x="166" y="140">every commit pays for the install</text>
    <g class="node node--muted"><rect x="369" y="6" width="330" height="30" rx="8" /><text x="534" y="21">COPY lockfile (cached)</text></g>
    <g class="node node--muted"><rect x="369" y="44" width="330" height="30" rx="8" /><text x="534" y="59">RUN install deps (cached)</text></g>
    <g class="node node--proc"><rect x="369" y="82" width="330" height="30" rx="8" /><text x="534" y="97">COPY source (changed)</text></g>
    <g class="node node--proc"><rect x="369" y="120" width="330" height="30" rx="8" /><text x="534" y="135">RUN build (rebuilt)</text></g>
    <text class="edge-label" x="534" y="178">only the source layers pay</text>
    <text class="edge-label" x="350" y="218">same one-line change to the code in both</text>
  </svg>
  <figcaption>Copy the dependency manifest first, install, and copy the source last</figcaption>
</figure>

I checked this with a small Python app: after appending a line to `app.py` and rebuilding, BuildKit reported the base, the `requirements.txt` copy and the `pip install` steps as `CACHED`, and re-ran only the final `COPY`.

Rules that keep the cache useful:

- **Manifest first**: `COPY package*.json ./`, `go.mod go.sum`, `requirements.txt` or `pom.xml`, then install, then `COPY . .`.
- **A `.dockerignore`** keeps `.git`, build output and local files out of the context. A changed file in the context breaks the cache for every `COPY . .`. The container course shows the usual entries in [small images]({{ site.baseurl }}{% link _ctr/03-03-small-images.md %}).
- **Do not put volatile values early**: a build timestamp, a commit SHA in an `ARG` or `ENV` at the top invalidates everything below it. Put such lines last.
- **Pin the base image** you build on (a tag you control, or a digest), or the cache moves when the upstream tag does.

## Multi-stage builds

A **multi-stage** Dockerfile builds in one stage and copies only the result into a small final one. That keeps compilers out of the shipped image; the container course explains [why and how]({{ site.baseurl }}{% link _ctr/03-03-small-images.md %}).

For CI there is a second gain: **stages are independent build targets**. BuildKit builds only the stages the target needs, and it runs independent stages in parallel.

```
# syntax=docker/dockerfile:1
FROM python:3.12-slim AS base
WORKDIR /app
COPY requirements.txt .

FROM base AS test
COPY requirements-dev.txt .
RUN pip install -r requirements.txt -r requirements-dev.txt
COPY . .
RUN pytest

FROM base AS build
RUN pip install --prefix=/install -r requirements.txt

FROM python:3.12-slim AS final
COPY --from=build /install /usr/local
COPY app.py /app/app.py
USER 10001
CMD ["python", "/app/app.py"]
```

`docker build --target test .` runs the tests inside the image environment. Plain `docker build .` builds the final stage; BuildKit sees that `test` is not needed and skips it, so the shipped image never carries test tools. Whether you run tests in the Dockerfile or in a separate CI step is a taste decision: tests in a step give better reports, tests in a stage give the identical environment for free.

## Cache mounts

The layer cache stores results, but a changed `requirements.txt` still re-downloads every package. A **cache mount** keeps a directory (the package manager's download cache) between builds, outside the image:

```
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install --prefix=/install -r requirements.txt
```

| Tool | Cache directory to mount |
|---|---|
| pip | `/root/.cache/pip` |
| npm | `/root/.npm` |
| Go | `/root/.cache/go-build` and `/go/pkg/mod` |
| Maven | `/root/.m2` |
| apt | `/var/cache/apt` and `/var/lib/apt` (remove the image's `docker-clean` hook first) |

The mount is never part of a layer, so it does not make the image bigger and it never ships. A cache mount is a speed-up, not a source of truth: the build must give the same result when the cache is empty.

## CI runners start empty

On a laptop the cache lives on disk between builds. A hosted CI runner is a fresh machine for every job, so the cache is empty and every build is a cold build, unless you **export the cache and import it** on the next run.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 132" role="img" aria-label="A CI build job on a fresh runner imports the layer cache from a cache store, builds the image reusing unchanged layers, and exports the updated cache back to the store. The cache store is either the registry, GitHub Actions cache, or a local directory restored by the CI cache feature.">
    <defs><marker id="fast-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M203 30H299" marker-end="url(#fast-head)" />
    <path class="edge" d="M299 62H203" marker-end="url(#fast-head)" />
    <path class="edge" d="M443 46H539" marker-end="url(#fast-head)" />
    <text class="edge-label" x="251" y="18">import</text>
    <text class="edge-label" x="251" y="86">export</text>
    <g class="node node--muted"><rect x="1" y="16" width="200" height="60" rx="8" /><text x="101" y="46">cache store</text></g>
    <g class="node node--proc"><rect x="301" y="16" width="140" height="60" rx="8" /><text x="371" y="46">build</text></g>
    <g class="node node--ok"><rect x="541" y="16" width="158" height="60" rx="8" /><text x="620" y="46">image pushed</text></g>
    <text class="edge-label" x="350" y="116">the next run starts warm</text>
  </svg>
  <figcaption>Cache moves in before the build and out after it, because the runner itself is thrown away</figcaption>
</figure>

With `docker buildx build`, the flags are `--cache-from` and `--cache-to`. The usual backends:

| Backend | Flag value | Good for |
|---|---|---|
| **Registry** | `type=registry,ref=registry.example.com/app:buildcache` | any CI; shared by all runners; costs registry storage and pull time |
| **GitHub Actions cache** | `type=gha` | GitHub-hosted runners; small and simple; subject to the repository cache size limit |
| **Local directory** | `type=local,src=/tmp/c` | when the CI's own cache feature saves and restores the directory |
| **Inline** | `--build-arg BUILDKIT_INLINE_CACHE=1` | cache stored in the pushed image itself; covers only the final stage |

Add `mode=max` to `--cache-to` so that the layers of the **intermediate** stages are exported too; the default exports only the final stage's layers, which loses most of the benefit of multi-stage.

```
$ docker buildx build \
    --cache-from type=registry,ref=registry.example.com/app:buildcache \
    --cache-to   type=registry,ref=registry.example.com/app:buildcache,mode=max \
    -t registry.example.com/app:1.4.2 --push .
```

> **Note:** the classic `docker` build driver (the older image store) cannot export a cache or build multi-platform images. If `--cache-to` fails with a message about the driver, create a `docker-container` builder (`docker buildx create --use`). The Buildx setup action in CI does this for you.

Cache keys are layer contents, so a poisoned cache is a real risk: do not let pull requests from forks write to a cache that the main branch reads.

> **Key idea:** build time is the layer cache: order the Dockerfile so slow, stable steps come first, use cache mounts for package downloads, and export and import the cache because a CI runner starts empty.
