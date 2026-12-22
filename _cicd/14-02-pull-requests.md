---
title: "Pull requests"
order: 2
level: pipeline
summary: "The ci.yml workflow: lint, test with a real database, and a build check, merged into one required status."
topics: ["ci.yml", "service containers", "required checks"]
takeaways:
  - "Lint, test and image check run in parallel, so the wait equals the slowest job."
  - "Add `merge_group:` to the trigger, or a merge queue waits forever."
  - "Cancel superseded runs here, but never in `release.yml`."
  - "Tests run against a real Postgres service container, so there is no mock to drift."
  - "Make the always-running `ci-ok` gate the only required check; it fails on failure or cancel."
---

## The job of the pull request workflow

Before anything merges, a machine answers one question: is this change safe to put on `main`? The answers must be fast, repeatable and the same for everyone. The workflow has three independent jobs that run **in parallel**, so the wait is as long as the slowest one, not the sum.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 222" role="img" aria-label="A pull request on the left starts three parallel jobs: lint, test and image. All three feed one gate called ci-ok, which is the single required check. The gate leads to the merge button.">
    <defs><marker id="pr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 110H196V40H261" marker-end="url(#pr-head)" />
    <path class="edge" d="M151 110H261" marker-end="url(#pr-head)" />
    <path class="edge" d="M151 110H196V180H261" marker-end="url(#pr-head)" />
    <path class="edge" d="M421 40H476V95H501" marker-end="url(#pr-head)" />
    <path class="edge" d="M421 110H501" marker-end="url(#pr-head)" />
    <path class="edge" d="M421 180H476V125H501" marker-end="url(#pr-head)" />
    <path class="edge" d="M641 110H661" marker-end="url(#pr-head)" />
    <g class="node node--muted"><rect x="1" y="90" width="150" height="40" rx="8" /><text x="76" y="110">pull request</text></g>
    <g class="node node--proc"><rect x="261" y="20" width="160" height="40" rx="8" /><text x="341" y="40">lint</text></g>
    <g class="node node--proc"><rect x="261" y="90" width="160" height="40" rx="8" /><text x="341" y="110">test + db</text></g>
    <g class="node node--proc"><rect x="261" y="160" width="160" height="40" rx="8" /><text x="341" y="180">image check</text></g>
    <g class="node node--call"><rect x="501" y="85" width="140" height="50" rx="8" /><text x="571" y="110">ci-ok</text></g>
    <g class="node node--ok"><rect x="661" y="85" width="98" height="50" rx="8" /><text x="710" y="110">merge</text></g>
  </svg>
  <figcaption>Three jobs in parallel, one gate that branch protection requires</figcaption>
</figure>

## ci.yml

```yaml
{% raw %}name: ci

on:
  pull_request:
  merge_group:

concurrency:
  group: ci-${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: true

permissions:
  contents: read

jobs:
  lint:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run lint

  test:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    services:
      postgres:
        image: postgres:17
        env:
          POSTGRES_PASSWORD: ci-only-password
        ports: ["5432:5432"]
        options: >-
          --health-cmd "pg_isready -U postgres"
          --health-interval 5s --health-timeout 5s --health-retries 10
    env:
      DB_HOST: localhost
      DB_PORT: "5432"
      DB_USER: postgres
      DB_PASSWORD: ci-only-password
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: actions/setup-node@v7
        with:
          node-version: 24
          cache: npm
      - run: npm ci
      - run: npm run migrate
      - run: npm test

  image:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
        with:
          persist-credentials: false
      - uses: docker/setup-buildx-action@v4
      - uses: docker/build-push-action@v7
        with:
          context: .
          push: false
          load: true
          tags: addressbook:ci
          cache-from: type=gha
          cache-to: type=gha,mode=max
      - name: Container starts and answers
        run: |
          docker run -d --name app -p 3000:3000 -e NODE_ENV=test addressbook:ci
          for i in $(seq 1 20); do
            curl -fsS localhost:3000/live && exit 0
            sleep 1
          done
          docker logs app
          exit 1

  ci-ok:
    if: ${{ always() }}
    needs: [lint, test, image]
    runs-on: ubuntu-latest
    steps:
      - run: |
          echo "results: ${{ join(needs.*.result, ' ') }}"
          test "${{ contains(needs.*.result, 'failure') || contains(needs.*.result, 'cancelled') }}" = "false"{% endraw %}
```

The image check starts the container **without** a database, so it probes `/live` (the process is up). The deeper `/ready` probe, which needs the database, is for the cluster. The service and its tests are the earlier sections' business; here only the wiring counts.

## Lessons from the file

| Line | Why |
|---|---|
| `merge_group:` | a merge queue builds the exact merge result and runs the workflow again; without this trigger the queue waits forever |
| `concurrency` with `cancel-in-progress` | a new push makes the old run useless; cancel it and save minutes. Do **not** do this in `release.yml` |
| `permissions: contents: read` | the default token can only read the code; this workflow never needs more |
| `persist-credentials: false` | the checkout does not leave a token in `.git/config` for later steps to read |
| `timeout-minutes` | a hung job otherwise runs for hours (the default is long) and costs money |
| `services: postgres` | tests run against a real database, started next to the job and checked with a health command; no mock to drift |
| `cache: npm` and `type=gha` | cache the package store and the image layers between runs; see the CI at scale section |
| `ci-ok` | one stable name for branch protection |

> **Note:** a required check that is **skipped** counts as passing in some setups, and a renamed job leaves the old required name waiting forever. The `ci-ok` job with `if: always()` avoids both: it always runs and fails when any dependency failed or was cancelled. Make `ci-ok` the only required check.

Secrets are not needed here: the database password is a throwaway for a database that lives for the length of the job. Pull requests from forks get no secrets and a read-only token anyway, which is why this workflow must not need them.

> **Key idea:** the pull request workflow runs independent jobs in parallel against real services, holds only read access, and reports through one always-running gate job that branch protection requires.
