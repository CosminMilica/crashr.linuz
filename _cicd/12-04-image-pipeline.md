---
title: "Image pipeline"
order: 4
level: containers-in-ci
summary: "A pipeline that builds an image on every commit, tests the image itself, pushes it only from the main branch and hands its digest to the deploy step."
topics: ["GitHub Actions", "build-push-action", "smoke test", "digest"]
takeaways:
  - "Pull requests build and test but never push; only `main` logs in and pushes."
  - "The push step outputs a digest, and the deploy job consumes it as `app@sha256:...`."
  - "Grant `packages: write` only on the job that pushes; keep the top-level permissions read-only."
  - "Unit tests do not prove the image: smoke test that it starts, answers a health check and runs as non-root."
  - "Scan the image you just built, not its base image tag."
---

## The shape

For a service that ships as an image, the pipeline has the same stages whatever the CI tool: build, check the image, push, deploy. Two rules shape it. **Pull requests build and test but never push.** And **the push step produces a digest that the deploy step consumes.**

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 132" role="img" aria-label="Pipeline stages left to right: unit tests, build image, scan and smoke-test the image, push to the registry only on the main branch, and deploy to staging using the digest. A label says pull requests stop after the smoke test.">
    <defs><marker id="pipe-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M122 40H150" marker-end="url(#pipe-head)" />
    <path class="edge" d="M272 40H300" marker-end="url(#pipe-head)" />
    <path class="edge" d="M422 40H450" marker-end="url(#pipe-head)" />
    <path class="edge" d="M572 40H600" marker-end="url(#pipe-head)" />
    <g class="node node--muted"><rect x="1" y="15" width="120" height="50" rx="8" /><text x="61" y="40">unit tests</text></g>
    <g class="node node--proc"><rect x="151" y="15" width="120" height="50" rx="8" /><text x="211" y="40">build image</text></g>
    <g class="node node--proc"><rect x="301" y="15" width="120" height="50" rx="8" /><text x="361" y="32">scan +</text><text x="361" y="50">smoke test</text></g>
    <g class="node node--ok"><rect x="451" y="15" width="120" height="50" rx="8" /><text x="511" y="32">push</text><text x="511" y="50">(main only)</text></g>
    <g class="node node--ok"><rect x="601" y="15" width="120" height="50" rx="8" /><text x="661" y="32">deploy</text><text x="661" y="50">by digest</text></g>
    <path class="edge" d="M1 90H421" />
    <text class="edge-label" x="211" y="116">pull requests stop here</text>
  </svg>
  <figcaption>Everything before the push runs for every pull request; the push and deploy only for merged code</figcaption>
</figure>

## A GitHub Actions workflow

Actions are pinned by full commit SHA, as the container course's [CI hardening]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}) module advises. Replace each placeholder with the SHA of the release you reviewed, and keep the version in a comment so a bot can update the pin.

```
{% raw %}name: image
on:
  push: { branches: [main] }
  pull_request:

permissions:
  contents: read

jobs:
  image:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    outputs:
      digest: ${{ steps.push.outputs.digest }}
    steps:
      - uses: actions/checkout@<full-40-char-commit-sha>        # v7
        with: { persist-credentials: false }
      - uses: docker/setup-buildx-action@<full-40-char-commit-sha>   # v4

      - name: Build for the tests (local only)
        uses: docker/build-push-action@<full-40-char-commit-sha>   # v7
        with:
          context: .
          load: true
          tags: app:test
          cache-from: type=gha
          cache-to: type=gha,mode=max

      - name: Smoke test the image
        run: |
          docker run -d --name app -p 8080:8080 app:test
          for i in $(seq 1 30); do curl -fsS localhost:8080/healthz && exit 0; sleep 1; done
          docker logs app; exit 1

      - name: Log in
        if: github.ref == 'refs/heads/main'
        uses: docker/login-action@<full-40-char-commit-sha>        # v4
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Push
        id: push
        if: github.ref == 'refs/heads/main'
        uses: docker/build-push-action@<full-40-char-commit-sha>   # v7
        with:
          context: .
          push: true
          tags: ghcr.io/${{ github.repository }}:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max{% endraw %}
```

How it works:

- The second `build-push-action` finds every layer in the cache that the first one just wrote, so building twice costs seconds, not minutes. That is the point of the cache from the previous module.
- `permissions` is read-only at the top and widened only for the job that must push (`packages: write`). The pull-request run cannot push, and the login and push steps are guarded by the branch.
- The push step exposes `digest` as an output. The next job reads `needs.image.outputs.digest` and deploys `ghcr.io/org/app@sha256:...`.
- The tag is the full commit SHA, which is immutable by convention. See [the previous module]({{ site.baseurl }}{% link _cicd/12-03-builders-and-tags.md %}) for the scheme.

> **Note:** `build-push-action` can also attach an SBOM and a provenance attestation to the image (`sbom: true`, `provenance: mode=max`). Signing it is the next step; the container course's [provenance]({{ site.baseurl }}{% link _ctr/03-05-provenance.md %}) module shows `cosign` signing in keyless mode, and the Supply-chain security section of this course puts it in the pipeline.

## Test the image, not only the code

Unit tests prove the code. They do not prove the **image**: that the right files were copied, the user can write where it must, the entrypoint starts and the port answers. A smoke test on the built image catches a whole class of "green CI, broken deploy".

| Check | How |
|---|---|
| Starts and answers | run it, poll the health endpoint, fail with `docker logs` |
| Runs as non-root | `docker inspect --format '{% raw %}{{.Config.User}}{% endraw %}'` is not empty or `0` |
| Config is valid | `docker run --rm app:test --check-config` (many servers have a dry-run flag) |
| Dependencies work together | `docker compose up -d --wait` with the database, then the end-to-end tests |
| Known vulnerabilities | scan the **built image**, not a base image; see [scanning]({{ site.baseurl }}{% link _ctr/03-02-scanning-patching.md %}) |

Scan the image you just built. A scanner pointed at a base image tag finds nothing about your own layers, and says nothing about what ships.

## Other CI systems

The same pipeline in GitLab CI uses the job `image:` and a BuildKit or Buildah job with `$CI_REGISTRY_IMAGE:$CI_COMMIT_SHA`, and passes the digest to later jobs with `artifacts: reports: dotenv`. In Jenkins it is a multibranch pipeline with `when { branch 'main' }` around the push stage. The rules do not change: no push from pull requests, one build per commit, deploy by digest.

> **Key idea:** build once per commit, test the built image and not only the code, push only from the main branch, and let the push step hand its digest to the deploy step so that production runs exactly what the tests saw.
