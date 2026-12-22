---
title: "Kinds of tests"
order: 5
level: larger-tests
summary: "Functional, browser, load, configuration, diff, acceptance, exploratory, probers, canary analysis and chaos tests: what each one is for."
topics: ["load test", "A/B diff", "probers", "chaos engineering"]
takeaways:
  - "Every larger test is a mix of three choices: which SUT, which data, which kind of verdict."
  - "Keep browser tests few and on critical journeys; locate elements by role or test id and let the tool wait."
  - "Load tests need a baseline from the same kind of machine; run them nightly with a short smoke version in the PR."
  - "An A/B diff test runs A against A first to filter noise, then a person reviews the A versus B differences."
  - "Probers must be read-only, canary analysis compares a slice against baseline, and a backup never restored is a hope."
---

## One map

All larger tests are a mix of the same three choices: which SUT, which data, which kind of verdict. Different mixes protect against different risks. This is the list, with the place where each usually runs:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 334" role="img" aria-label="Three columns. Before merge: functional tests, contract tests, configuration smoke test, automated acceptance tests. Before release: browser tests, load and stress tests, A/B diff tests, exploratory testing. In production: probers, canary analysis, chaos and disaster recovery drills.">
    <rect class="band" x="0" y="0" width="240" height="330" rx="10" />
    <rect class="band" x="260" y="0" width="240" height="330" rx="10" />
    <rect class="band" x="520" y="0" width="240" height="330" rx="10" />
    <text class="band-label" x="120" y="24" text-anchor="middle">Before merge</text>
    <text class="band-label" x="380" y="24" text-anchor="middle">Before release</text>
    <text class="band-label" x="640" y="24" text-anchor="middle">In production</text>
    <g class="node node--proc"><rect x="20" y="50" width="200" height="48" rx="8" /><text x="120" y="74">functional</text></g>
    <g class="node node--proc"><rect x="20" y="118" width="200" height="48" rx="8" /><text x="120" y="142">contract</text></g>
    <g class="node node--proc"><rect x="20" y="186" width="200" height="48" rx="8" /><text x="120" y="210">config smoke</text></g>
    <g class="node node--proc"><rect x="20" y="254" width="200" height="48" rx="8" /><text x="120" y="278">acceptance</text></g>
    <g class="node node--call"><rect x="280" y="50" width="200" height="48" rx="8" /><text x="380" y="74">browser</text></g>
    <g class="node node--call"><rect x="280" y="118" width="200" height="48" rx="8" /><text x="380" y="142">load, stress</text></g>
    <g class="node node--call"><rect x="280" y="186" width="200" height="48" rx="8" /><text x="380" y="210">A/B diff</text></g>
    <g class="node node--call"><rect x="280" y="254" width="200" height="48" rx="8" /><text x="380" y="278">exploratory</text></g>
    <g class="node node--ok"><rect x="540" y="50" width="200" height="48" rx="8" /><text x="640" y="74">probers</text></g>
    <g class="node node--ok"><rect x="540" y="118" width="200" height="48" rx="8" /><text x="640" y="142">canary analysis</text></g>
    <g class="node node--ok"><rect x="540" y="186" width="200" height="48" rx="8" /><text x="640" y="210">chaos, DR drills</text></g>
  </svg>
  <figcaption>A typical placement, not a rule: cheap and stable on the left, realistic and risky on the right</figcaption>
</figure>

| Kind | SUT | Data | Verdict |
|---|---|---|---|
| **Functional** | one machine or isolated environment | handcrafted | assertions |
| **Browser and device** | isolated environment | handcrafted | assertions |
| **Load and stress** | isolated, production-like | generated or replayed | metrics against thresholds or a baseline |
| **Configuration** | one machine | none | "it starts" |
| **A/B diff** | two isolated copies | sampled or replayed traffic | differences reviewed by a person |
| **Acceptance (UAT)** | one machine or isolated | handcrafted, written with the customer | assertions |
| **Exploratory** | staging or production | real or a known test set | a person's judgement |
| **Probers** | production | production, read-only | assertions |
| **Canary analysis** | production, a slice | production | metrics, canary against baseline |
| **Chaos and DR** | production, or a staging copy | production plus injected faults | metrics, a person |

## Functional and browser tests

A **functional test** starts the real binary and talks to it through its public interface, the way a client would: HTTP, gRPC, a command line. It covers what a class-level test cannot: start-up, routing, serialization, and the way several services work together. With several services this is also the cheapest way to find that two teams read an interface differently.

A **browser test** drives the real application as a user does. It is the slowest and most fragile kind, so keep few and keep them to the critical journeys. Playwright, Cypress and Selenium are the usual tools. Whatever the tool, locate elements the way a user would (by role and visible text, or by a stable test id) and let the tool wait for conditions:

```ts
import { test, expect } from '@playwright/test';

test('paying shows the order number', async ({ page }) => {
  await page.goto('/cart');
  await page.getByRole('button', { name: 'Pay' }).click();
  await expect(page.getByTestId('order-number')).toBeVisible();   // waits and retries
});
```

For mobile, run on emulators in CI and on a small farm of real devices before a release.

## Load and stress tests

A **load test** sends realistic traffic at the expected level and checks that latency and errors stay within a limit. A **stress test** goes past that, to find where and how the system breaks. Both look at the system as a whole, and many problems (queues, pools, retries, cache stampedes) show only with many users at once.

```js
import http from 'k6/http';
import { check } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 50 },   // ramp up
    { duration: '5m', target: 50 },   // hold
    { duration: '1m', target: 0 },    // ramp down
  ],
  thresholds: {                        // a failed threshold makes the run exit non-zero
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<400'],
  },
};

export default function () {
  const r = http.get(`${__ENV.BASE_URL}/api/products`);
  check(r, { 'status is 200': (x) => x.status === 200 });
}
```

k6, Locust and Gatling are common choices. Three things decide whether the result means anything:

- **Noise.** A shared CI runner gives different speeds on different days. Compare a run with a baseline measured **on the same kind of machine, with the same topology**, rather than with a fixed number from another day.
- **Realistic mix.** Replay a sample of real traffic shapes instead of one URL in a loop.
- **Do not run it on every commit.** It is slow and noisy: run it nightly or before release, and keep a short smoke version (a minute, a few users) in the pull request.

The Systems Performance course has the method: [how to ramp load and sanity-check the numbers]({{ site.baseurl }}{% link _perf/12-05-load-and-checks.md %}) and [what kinds of benchmark exist]({{ site.baseurl }}{% link _perf/12-03-benchmark-types.md %}).

## Configuration tests

Many failures are a good binary with a bad config. A **configuration test** starts the binary with the real configuration (or the real config for each environment) and passes if it starts and reports healthy. It needs almost no data and no assertions, and it is cheap, so run it on every change to code or config.

Add static checks in front of it: lint and schema-validate the files (Helm charts, Kubernetes manifests, Terraform, `nginx -t`-style built-in checks, a JSON Schema for your own settings). They are quick and catch typos before any environment is needed. For Terraform the Terraform course lays out the whole ladder, from `fmt` and `validate` to `terraform test`, in [Safety layers]({{ site.baseurl }}{% link _tf/13-01-safety-layers.md %}).

## A/B diff tests

Instead of writing assertions, run **two copies** of the system, the current version A and the candidate B, send both the same traffic and compare the responses. Every difference is either an intended change or a regression, and a person decides which.

- It finds the unexpected side effects that nobody thought to assert, which makes it strong for migrations and rewrites.
- **Run A against A first.** Differences between two identical versions are noise (timestamps, ids, ordering). Filter them out before comparing A with B.
- The hard parts are **noise**, **traffic coverage**, and a human **approval** step. Make that step part of review: the diff report is attached to the pull request and someone has to accept it.

The same idea applies to screenshots (visual regression tools compare images) and to generated files such as an API schema.

## Acceptance and exploratory tests

A unit test written by the author of the code proves "it works as I understood it". An **acceptance test** is written from the customer's side to prove "it works as intended": it drives a user journey through the public interface. Behaviour-driven tools (Cucumber and similar) let non-programmers read the scenarios; where the people who define behaviour read code anyway, plain tests with good names do the same job.

**Exploratory testing** is a person trying to break the product by following new paths, not repeating a script. It finds the things nobody imagined. It does not scale, so every bug it finds should become an automated test. A **bug bash**, where a team spends an hour exploring together, is a cheap form of it before a release.

## Probers and canary analysis

These two move testing into production, where bugs are already visible to users, so they must be safe.

- **Probers** are small functional tests that run on a schedule against production with **read-only**, well-known actions: "the search page returns results", "the login page loads". They are monitoring that is written like a test. Prometheus blackbox exporter and hosted synthetic-monitoring services do this.
- **Canary analysis** compares a new version, serving a small share of traffic, with the old one: error rate, latency, saturation, business metrics. If the canary is worse, the rollout stops or rolls back automatically. Argo Rollouts and Flagger do this on Kubernetes. The Continuous delivery section covers the rollout side.

> **Note:** a prober that writes (places an order, sends an e-mail) changes production. Use a dedicated test account, a clear marker on its data, and cleanup, or do not write at all.

## Chaos and disaster recovery

These tests ask "what happens when something fails?": a node dies, a dependency slows down, a region is gone, a backup must be restored.

- **Chaos engineering** injects small faults on purpose (kill instances, add latency, drop traffic) and watches whether the system stays healthy. Chaos Mesh, LitmusChaos and the fault-injection services of the cloud providers do this. Start in staging, with a single small fault and a clear stop button, and only move to production when the system should already tolerate it.
- **Disaster recovery drills** are the rare, big version: restore from backup, fail over to another region, work without a key service. The part most teams skip is the one that matters: **actually restore the backup** and check the data. A backup that was never restored is a hope.

> **Key idea:** choose a kind of larger test by the risk it covers (bad wiring, UI, load, config, side effects, intent, production health, failure), run the cheap ones before merge, the realistic ones before release, and keep anything that touches production safe and read-only.
