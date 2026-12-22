---
title: "Cheat sheet"
order: 8
level: ci-at-scale
summary: "Section 11 on one page: hermetic tests, speed, caching, sharding, selection, merge queues and flaky tests."
topics: ["cheat sheet"]
---

## CI at scale on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/11-01-hermetic-tests.md %}">Hermetic tests</a></h3>
    <dl>
      <dt>hermetic</dt><dd>the test owns its world: same code, same result</dd>
      <dt>gate = hermetic</dt><dd>only deterministic tests may block a merge</dd>
      <dt><code>services:</code></dt><dd>a fresh database container per job</dd>
      <dt>record / replay</dt><dd>cheap, but brittle; refresh on a schedule</dd>
      <dt>presubmit</dt><dd>fast subset, blocks the merge</dd>
      <dt>post-submit</dt><dd>larger and slower, alerts, does not block</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/11-02-fast-pipelines.md %}">Fast pipelines</a></h3>
    <dl>
      <dt>~10 min</dt><dd>target for the verdict that gates a merge</dd>
      <dt>order</dt><dd>cheap checks first, <code>needs:</code> for the rest</dd>
      <dt><code>concurrency</code></dt><dd>cancel superseded runs on pull requests only</dd>
      <dt><code>timeout-minutes</code></dt><dd>on every job</dd>
      <dt>fail fast</dt><dd>between stages yes, between shards no</dd>
      <dt>build once</dt><dd>one artifact, tagged by SHA, promoted</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/11-03-caching.md %}">Caching</a></h3>
    <dl>
      <dt>key</dt><dd>OS + tool version + <code>hashFiles(lockfile)</code></dd>
      <dt>restore-keys</dt><dd>prefix fallback for a partial hit</dd>
      <dt><code>cache: npm</code></dt><dd>built-in cache of <code>setup-*</code> actions</dd>
      <dt><code>type=gha</code></dt><dd>BuildKit layer cache; <code>mode=max</code> for all stages</dd>
      <dt>limits</dt><dd>branch scoped, size capped, old entries evicted</dd>
      <dt>poisoning</dt><dd>untrusted runs must not write what trusted jobs read</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/11-04-parallel-jobs.md %}">Parallel jobs</a></h3>
    <dl>
      <dt>matrix</dt><dd>same tests, many environments</dd>
      <dt>shard</dt><dd>different tests per runner: <code>--shard=i/n</code></dd>
      <dt><code>fail-fast: false</code></dt><dd>see every failing shard at once</dd>
      <dt>balance</dt><dd>split by recorded duration, not file count</dd>
      <dt>gate job</dt><dd><code>if: always()</code>, the only required check</dd>
      <dt>GitLab</dt><dd><code>parallel: N</code>, <code>CI_NODE_INDEX</code></dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/11-05-test-selection.md %}">Test selection</a></h3>
    <dl>
      <dt>path filter</dt><dd><code>paths:</code>, <code>dorny/paths-filter</code>, <code>rules:changes</code></dd>
      <dt>affected</dt><dd><code>nx affected</code>, <code>turbo --filter</code></dd>
      <dt>graph</dt><dd>Bazel <code>rdeps</code>, Pants <code>--changed-since</code></dd>
      <dt>shared config</dt><dd>selects everything</dd>
      <dt>skipped</dt><dd>counts as success in the gate, failed does not</dd>
      <dt>safety net</dt><dd>full run on main after each merge</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/11-06-merge-queues.md %}">Merge queues</a></h3>
    <dl>
      <dt>why</dt><dd>green alone does not mean green together</dd>
      <dt><code>merge_group</code></dt><dd>trigger needed for GitHub queue runs</dd>
      <dt>batching</dt><dd>cheaper CI, needs bisecting on failure</dd>
      <dt>GitLab</dt><dd>merge trains</dd>
      <dt><code>git bisect run</code></dt><dd>first bad commit in about log2(n) runs</dd>
      <dt>red main</dt><dd>revert first, fix after</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _cicd/11-07-flaky-tests.md %}">Flaky tests</a></h3>
    <dl>
      <dt>flaky</dt><dd>pass and fail on the same commit</dd>
      <dt>retries</dt><dd>allowed, but reported as flaky</dd>
      <dt>quarantine</dt><dd>out of the gate, still run, issue + owner + date</dd>
      <dt>repeat</dt><dd>run a test 50 to 100 times to reproduce</dd>
      <dt>cost</dt><dd>timeouts, cancels, selection, quotas, dashboards</dd>
      <dt>schedule</dt><dd>nightly run keeps idle projects healthy</dd>
    </dl>
  </section>
</div>
