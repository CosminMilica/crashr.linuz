---
title: "Small images"
order: 3
level: images
summary: "Build images with less in them: multi-stage builds, distroless and scratch bases, BuildKit secret mounts, a non-root user and checked downloads."
topics: ["multi-stage", "distroless", "BuildKit secrets", "Dockerfile"]
takeaways:
  - "Less inside means fewer CVEs and no shell or `curl` for an intruder; use multi-stage builds to ship only the built result."
  - "Distroless has no shell or package manager, `scratch` is for static binaries, and Alpine uses musl instead of glibc."
  - "Pass build secrets with `RUN --mount=type=secret`, never ARG, ENV or COPY, and keep a `.dockerignore`."
  - "Set a numeric non-root `USER` (like `10001`) so Kubernetes `runAsNonRoot` can verify it."
  - "Debug shell-less images with `kubectl debug` ephemeral containers, not by shipping tools in production."
---

## Less inside, less to attack

Every file in an image is something to patch, scan and, if an attacker gets a shell, to use. A build image holds a compiler, a package manager, `curl`, a shell: perfect tools for the intruder. The runtime image needs only your program and what it loads.

A small image gives you:

- fewer packages, so fewer CVEs and a shorter scan report;
- no shell, `curl` or package manager for an attacker to use after a break-in;
- faster pulls and starts.

The price is debugging. You solve that with ephemeral debug containers, not by shipping tools in production (see the end of this module).

## Multi-stage builds

A **multi-stage** Dockerfile has several `FROM` lines. Early stages build; the last stage is the image you ship, and it copies only the results from the others. Everything else is thrown away.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 200" role="img" aria-label="A multi-stage build. The build stage holds the compiler, the source code, the package manager and the build caches, and is thrown away. Only the compiled binary is copied with COPY --from into the final stage, which is a distroless or scratch image run as a non-root user. That final stage is the image that gets pushed.">
    <defs><marker id="small-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M250 98H400" marker-end="url(#small-head)" />
    <text class="edge-label" x="325" y="82">COPY --from</text>
    <text class="edge-label" x="325" y="120">binary only</text>
    <g class="node node--muted"><rect x="1" y="6" width="248" height="38" rx="8" /><text x="125" y="25">stage 1: build</text></g>
    <g class="node node--muted"><rect x="1" y="54" width="248" height="38" rx="8" /><text x="125" y="73">compiler, source</text></g>
    <g class="node node--muted"><rect x="1" y="102" width="248" height="38" rx="8" /><text x="125" y="121">package manager</text></g>
    <g class="node node--muted"><rect x="1" y="150" width="248" height="38" rx="8" /><text x="125" y="169">caches: discarded</text></g>
    <g class="node node--ok"><rect x="402" y="6" width="297" height="38" rx="8" /><text x="550" y="25">stage 2: final image</text></g>
    <g class="node node--proc"><rect x="402" y="54" width="297" height="38" rx="8" /><text x="550" y="73">/app (static binary)</text></g>
    <g class="node node--proc"><rect x="402" y="102" width="297" height="38" rx="8" /><text x="550" y="121">USER 65532 (non-root)</text></g>
    <g class="node node--call"><rect x="402" y="150" width="297" height="38" rx="8" /><text x="550" y="169">this is what you push</text></g>
  </svg>
  <figcaption>Only the final stage becomes the image; the toolchain stays behind in a stage that is never pushed</figcaption>
</figure>

A Go service, the easy case because the binary is static:

```
# syntax=docker/dockerfile:1
FROM golang:1.24 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 go build -trimpath -o /out/app ./cmd/app

FROM gcr.io/distroless/static:nonroot
COPY --from=build /out/app /app
ENTRYPOINT ["/app"]
```

Use a current Go version in `golang:`; pin it as described in the Provenance module. The same shape works for other languages: build in a fat stage, copy the artefact (a JAR, a Python virtualenv, `node_modules` after `npm ci --omit=dev`) into a lean runtime stage.

> **Note:** multi-stage keeps build-stage *files* out of the shipped image, but the build stage still exists in your local build cache and in `docker history` of that stage. Secrets still belong in secret mounts, below.

## Choosing a base image

| Base | What you get | Watch out for |
|---|---|---|
| `debian`, `ubuntu` | full distribution, familiar, large | many packages, many scan findings; shell and apt stay |
| `-slim` variants | the same distribution with the extras removed | still has a shell and package manager |
| **Alpine** | tiny base, `apk`, BusyBox | **musl** libc instead of glibc: some binaries and Python wheels misbehave; still has a shell |
| **Distroless** (Google) | only the runtime: libc or language runtime, certificates, timezone data. No shell, no package manager | needs multi-stage; debugging needs a `:debug` tag or a debug container |
| **`scratch`** | an empty image | only for fully static binaries; you must copy in CA certificates and `/etc/passwd` entries yourself |
| Hardened minimal images (Chainguard, Docker Hardened Images and similar) | distroless-style images rebuilt often, with SBOMs and signatures | vendor choice, check the licence and update policy |

Distroless images come in variants such as `static` (for static binaries), `base` (adds glibc), and ones for Java, Python and Node.js. The `:nonroot` tag sets a numeric non-root user (65532).

> **Note:** do not pick a base on size alone. A tiny base that nobody rebuilds is worse than a larger one you rebuild every week. Pick a source that publishes fixes fast, and rebuild.

## Secrets at build time

Build steps often need a credential: a private npm registry, a Git token, a licence key. The wrong ways leak, as the first module showed:

| Wrong | Why |
|---|---|
| `ARG NPM_TOKEN` / `ENV NPM_TOKEN` | stored in the config and shown by `docker history` |
| `COPY .npmrc .` then `RUN rm .npmrc` | file stays in its layer |
| `COPY . .` with no `.dockerignore` | `.env`, `.git` and cloud credential folders get copied |

**BuildKit** has been the default builder in Docker since version 23. It can mount a secret into one `RUN` step only. The file exists at `/run/secrets/<id>` while that command runs, and is never written to a layer:

```
# syntax=docker/dockerfile:1
FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm ci
```

```
$ docker build --secret id=npmrc,src=$HOME/.npmrc -t myapp:1.4.2 .
$ docker build --secret id=tok,env=GITHUB_TOKEN -t myapp:1.4.2 .   # from an environment variable
```

I tested the pattern with a `cat /run/secrets/tok` step: the value does not show in `docker history`, and the layer tar archives contain no copy of the file. For a private Git repository use `--mount=type=ssh` with `docker build --ssh default`, which forwards your agent without copying the key.

Also add a `.dockerignore`, so the build context never contains what must not be copied:

```
.git
.env
*.pem
node_modules
```

## Run as a non-root user

Set the user in the image, so it is the safe default wherever the image runs. Use a **numeric** ID: an admission policy or Kubernetes `runAsNonRoot` cannot verify a user name.

```
FROM alpine:3.20
RUN addgroup -g 10001 app && adduser -D -u 10001 -G app app
COPY --chown=10001:10001 app /app
USER 10001:10001
ENTRYPOINT ["/app"]
```

`docker inspect --format '{% raw %}{{.Config.User}}{% endraw %}' IMAGE` should print the numbers, not an empty line. Which flags and mounts the container is then started with is covered in the Running containers section.

## Dockerfile hygiene

- **No SSH daemon, no `sudo`, no `curl | sh`.** Containers are managed through the runtime or orchestrator, never by logging in.
- **Verify what you download.** Mouat's advice to check signatures and checksums still stands. BuildKit can do it for you: `ADD --checksum=sha256:<hash> https://example.com/tool.tgz /tmp/`. Prefer one distribution package, or a release with a signature.
- **Install lean.** `apt-get install --no-install-recommends ...` and `rm -rf /var/lib/apt/lists/*` in the same `RUN`, so the cache never lands in a layer.
- **Pin versions** in lock files (`package-lock.json`, `go.sum`, `requirements.txt` with hashes), not only the base.
- **One process, no setuid files.** If you need to, `find / -perm -4000` in the image and remove what the app does not use.
- **Lint it.** `docker build --check .` runs BuildKit's own rules (it warns about `ENV PASSWORD=...`: I tried it). `hadolint` and `trivy config .` add more.

## Debugging a shell-less image

You do not need a shell in the image to debug it. In Kubernetes, attach an **ephemeral container** that brings its own tools and shares the pod's namespaces:

```
$ kubectl debug -it mypod --image=busybox:1.36 --target=app
```

With plain Docker, run a tools image in the target's namespaces: `docker run --rm -it --pid=container:web --net=container:web busybox sh`. Or use the `:debug` tag of a distroless image in a non-production copy.

> **Key idea:** ship only what the program needs: build in a fat stage, copy the result into a distroless or scratch image with a numeric non-root user, and give build steps their secrets through BuildKit secret mounts, never through ARG, ENV or COPY.
