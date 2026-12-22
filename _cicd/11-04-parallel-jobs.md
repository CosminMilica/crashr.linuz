---
title: "Parallel jobs"
order: 4
level: ci-at-scale
summary: "Split a slow test suite across runners with matrices and shards, balance the shards, and keep one required check for the whole set."
topics: ["matrix", "sharding", "parallel", "required checks"]
takeaways:
  - "A matrix runs the same tests in many environments; sharding splits different tests and cuts wall time."
  - "Set `fail-fast: false` on shards and give each shard's artifact a unique name."
  - "Require only one `gate` job with `if: always()`, so changing the shard count never strands branch protection."
  - "A skipped job is not a failed job: check the needed job result for `success` explicitly."
  - "Balance shards by measured file duration, and stop adding shards when setup time equals test time."
---

## Two kinds of parallelism

When one job dominates the pipeline, split it. There are two different splits, and people mix them up.

| | Matrix | Sharding |
|---|---|---|
| Question | the **same tests** in many environments | **different tests** in the same environment |
| Example | Node 20 and 22, Linux and Windows | tests 1-250 on runner 1, tests 251-500 on runner 2 |
| Effect on time | none (more coverage, same wall time) | wall time drops |
| Effect on cost | runner minutes multiply | roughly the same, plus startup overhead |

Sharding is the one that shortens feedback. It costs a little more in total (every shard installs and builds), so measure before and after.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 230" role="img" aria-label="A test suite that takes twenty minutes on one runner is split into four shards. Each shard installs dependencies from the cache, runs a quarter of the tests in about five minutes, and uploads its report. A final job merges the four reports and is the single required check. The wall time is the slowest shard plus setup and merge.">
    <defs><marker id="pj-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="5" y="90" width="130" height="50" rx="8" /><text x="70" y="115">suite</text></g>
    <g class="node node--proc"><rect x="250" y="10" width="200" height="40" rx="8" /><text x="350" y="30">shard 1/4</text></g>
    <g class="node node--proc"><rect x="250" y="65" width="200" height="40" rx="8" /><text x="350" y="85">shard 2/4</text></g>
    <g class="node node--proc"><rect x="250" y="120" width="200" height="40" rx="8" /><text x="350" y="140">shard 3/4</text></g>
    <g class="node node--call"><rect x="250" y="175" width="200" height="40" rx="8" /><text x="350" y="195">shard 4/4 (slow)</text></g>
    <g class="node node--ok"><rect x="570" y="90" width="160" height="50" rx="8" /><text x="650" y="115">gate</text></g>
    <path class="edge" d="M135 115H190V30H250" marker-end="url(#pj-head)" />
    <path class="edge" d="M135 115H190V85H250" marker-end="url(#pj-head)" />
    <path class="edge" d="M135 115H190V140H250" marker-end="url(#pj-head)" />
    <path class="edge" d="M135 115H190V195H250" marker-end="url(#pj-head)" />
    <path class="edge" d="M450 30H510V100H570" marker-end="url(#pj-head)" />
    <path class="edge" d="M450 85H490V113H570" marker-end="url(#pj-head)" />
    <path class="edge" d="M450 140H490V127H570" marker-end="url(#pj-head)" />
    <path class="edge" d="M450 195H510V138H570" marker-end="url(#pj-head)" />
    <text class="edge-label" x="160" y="75">split</text>
    <text class="edge-label" x="650" y="165">merge reports</text>
  </svg>
  <figcaption>Wall time is the slowest shard plus setup; one gate job reports for all of them</figcaption>
</figure>

## Sharding in GitHub Actions

Most test runners can split their own file list: Jest and Vitest have `--shard=i/n`, Playwright has `--shard=i/n`, `pytest-xdist` splits across processes on one machine, and plugins such as `pytest-split` split across runners. Pick the one your runner offers. Here is Jest:

```
{% raw %}jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    strategy:
      fail-fast: false
      matrix:
        shard: [1, 2, 3, 4]
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npx jest --ci --shard=${{ matrix.shard }}/4 --coverage
      - uses: actions/upload-artifact@v7
        with:
          name: coverage-${{ matrix.shard }}
          path: coverage/

  gate:
    needs: test
    if: always()
    runs-on: ubuntu-latest
    steps:
      - run: test "${{ needs.test.result }}" = "success"{% endraw %}
```

Points that matter:

- **`fail-fast: false`** so one red shard does not hide failures in the others.
- **Unique artifact names per shard**: since version 4 of the artifact actions, two uploads with the same name collide. Merge them later with `actions/upload-artifact/merge` or download with a pattern.
- **One gate job.** A matrix produces checks named `test (1)`, `test (2)` and so on. If you require those in branch protection and later change the shard count, the required checks no longer exist and every pull request is stuck waiting. Require **only** the `gate` job. The `if: always()` makes the gate run (and fail) when a shard fails; without it the gate would be skipped, and a skipped required check can count as passing in some setups.

> **Note:** a skipped job is not a failed job. Anywhere you aggregate results, check `needs.<job>.result` for the value `success` explicitly instead of relying on "the job did not fail".

## Balance the shards

Splitting by file count or by name is uneven: one shard gets the big integration files and runs three times longer than the rest, and the wall time is set by that shard. Better:

1. record the duration of every test file in each run;
2. next run, assign files to shards so that the sums are about equal (a greedy "longest first" works well);
3. put new files, which have no timing yet, on the shortest shard.

Several tools do this: `pytest-split` and `knapsack`-style plugins read stored timings, Playwright and Jest offer sharding by file, and hosted CI services have a timing based split built in. In GitLab CI, `parallel: N` creates N copies of a job and sets `CI_NODE_INDEX` and `CI_NODE_TOTAL`, which splitters read:

```
test:
  stage: test
  parallel: 4
  script:
    - npm ci
    - npx jest --ci --shard=$CI_NODE_INDEX/$CI_NODE_TOTAL
  artifacts:
    when: always
    paths: [coverage/]
```

`parallel:matrix:` is GitLab's version of a matrix: it runs a job for every combination of variables.

## When parallelism stops paying

| Limit | What you see |
|---|---|
| Setup overhead | each shard spends two minutes on checkout, install and start, so eight shards of a five-minute suite are slower than four |
| Runner availability | shards queue for runners, wall time grows |
| Shared resources | all shards hit the same database or API and fail each other; give each shard its own (module 1) |
| Cost | the bill is per runner minute, not per wall minute |
| Merge of results | coverage and reports need a merge step |

Pick the number of shards so that test time and setup time are about equal, then stop.

> **Key idea:** shard the slow suite across runners, balance by measured duration, keep `fail-fast` off between shards, and make one aggregate gate job the only required check so that changing the shard count never breaks branch protection.
