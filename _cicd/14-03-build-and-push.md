---
title: "Build & push"
order: 3
level: pipeline
summary: "The first stage of release.yml: build the image once, push it to GHCR and hand its digest to every later stage."
topics: ["GHCR", "digest", "BuildKit", "release.yml"]
takeaways:
  - "`release.yml` runs on `main`, builds once and outputs the digest that every later job deploys."
  - "Use `cancel-in-progress: false` for releases: two quick merges must queue, not kill each other."
  - "Tag the image with the commit SHA for people, but deploy by digest: a tag can move, a digest cannot."
  - "The build job needs only `packages: write`; `GITHUB_REPOSITORY` must be lowercased for the registry."
  - "Never deploy `:latest`; it says nothing about what runs and has no previous version."
---

## One build, one digest

`release.yml` starts when a commit lands on `main`. Its first job builds the image, pushes it to the GitHub Container Registry (GHCR) and **outputs the digest**. Every later job receives that output and deploys `image@sha256:...`.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 222" role="img" aria-label="The main commit goes into the build job. The build job pushes an image to GHCR, and also publishes its digest as a job output. Three later stages, staging, canary and promote, receive that digest.">
    <defs><marker id="bp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 60H201" marker-end="url(#bp-head)" />
    <path class="edge" d="M361 60H441" marker-end="url(#bp-head)" />
    <path class="edge" d="M281 80V120H126V150" marker-end="url(#bp-head)" />
    <path class="edge" d="M281 80V150" marker-end="url(#bp-head)" />
    <path class="edge" d="M281 80V120H436V150" marker-end="url(#bp-head)" />
    <text class="edge-label" x="401" y="46">push</text>
    <text class="edge-label" x="351" y="108">digest</text>
    <g class="node node--muted"><rect x="1" y="40" width="150" height="40" rx="8" /><text x="76" y="60">main commit</text></g>
    <g class="node node--proc"><rect x="201" y="40" width="160" height="40" rx="8" /><text x="281" y="60">build job</text></g>
    <g class="node node--call"><rect x="441" y="40" width="160" height="40" rx="8" /><text x="521" y="60">GHCR</text></g>
    <g class="node node--proc"><rect x="56" y="150" width="140" height="40" rx="8" /><text x="126" y="170">staging</text></g>
    <g class="node node--proc"><rect x="211" y="150" width="140" height="40" rx="8" /><text x="281" y="170">canary</text></g>
    <g class="node node--ok"><rect x="366" y="150" width="140" height="40" rx="8" /><text x="436" y="170">promote</text></g>
  </svg>
  <figcaption>The digest travels as a job output; the image bytes stay in the registry</figcaption>
</figure>

## The Dockerfile

A multi-stage build keeps compilers and dev packages out of the final image. Image hardening, scanning and signing belong to the container course: see [Small images]({{ site.baseurl }}{% link _ctr/03-03-small-images.md %}) and [Provenance]({{ site.baseurl }}{% link _ctr/03-05-provenance.md %}).

```dockerfile
FROM node:24-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules node_modules
COPY src src
USER node
EXPOSE 3000
CMD ["node", "src/app.js"]
```

## release.yml, build job

```yaml
{% raw %}name: release

on:
  push:
    branches: [main]

concurrency:
  group: release
  cancel-in-progress: false

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    permissions:
      contents: read
      packages: write
    outputs:
      image: ${{ steps.name.outputs.repo }}@${{ steps.push.outputs.digest }}
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - name: Lowercase image name
        id: name
        run: echo "repo=ghcr.io/${GITHUB_REPOSITORY,,}" >> "$GITHUB_OUTPUT"
      - uses: docker/setup-buildx-action@v4
      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - name: Build and push
        id: push
        uses: docker/build-push-action@v7
        with:
          context: .
          push: true
          tags: ${{ steps.name.outputs.repo }}:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max{% endraw %}
```

`cancel-in-progress: false` matters here: two quick merges must **queue**, not kill each other, or a half-deployed release is abandoned. Newer pushes wait for the running release to finish.

## Tags and digests

| | Tag (`:abc123`) | Digest (`@sha256:...`) |
|---|---|---|
| What it is | a name that points to an image | a hash of the image manifest |
| Can change? | yes, anyone with push rights can move it | never; a changed image has a new digest |
| Good for | humans, browsing, finding a build by commit | deploying, auditing, rolling back |

The job tags the image with the commit SHA so people can find it, but it **deploys by digest**. A manifest with `image: ghcr.io/org/app@sha256:...` always means exactly the bytes you tested in staging.

Details that bite:

- `GITHUB_REPOSITORY` keeps the case of your organisation name, and registry names must be lowercase, hence the extra step.
- The job needs `packages: write`, and nothing else beyond reading the code. The token lives for the job only.
- By default the build action also stores build attestations (provenance) next to the image, so the digest it prints is that of the multi-platform index. That is fine: deploy the printed digest. Signing and verifying are covered in the Container course's [Provenance]({{ site.baseurl }}{% link _ctr/12-02-slsa-provenance.md %}) module and the Securing pipelines section.
- The `type=gha` cache has a size limit and evicts old entries; for large builds use a registry cache, as the CI at scale section explains.

> **Note:** do not use `:latest` as the thing you deploy. It says nothing about what is running, and rolling back to "the previous latest" is impossible.

> **Key idea:** build the image once on `main`, tag it with the commit for humans, and pass its digest as a job output so every later stage deploys exactly the same bytes.
