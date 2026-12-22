---
title: "Integration tests"
order: 2
level: testing-code
summary: "Integration tests swap fakes for real components: what they find that unit tests cannot, and why they must run on seeded data, never a copy of production."
topics: ["integration tests", "test data", "least privilege", "test environments"]
takeaways:
  - "Unit tests with doubles are blind to wrong headers, schema drift, missing timeouts and refused permissions between real parts."
  - "Never copy production into tests; use synthetic seed data rebuilt on every run, since scrub scripts miss fields."
  - "Give tests their own low-privilege credentials and QA or sandbox endpoints, and keep test secrets out of the repo."
  - "Log at each boundary and verify the externally visible result on the other side, not just a `200`."
  - "Test security rules that span components, such as the gateway rejecting a token or an expired certificate failing closed."
---

## What unit tests cannot see

A unit test replaces the database, the queue and the other services with doubles. That makes it fast and stable, and blind to everything between the parts: a wrong header name, a schema that drifted, a timeout nobody configured, a permission the real service refuses. An **integration test** puts real components back and checks the path end to end.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 210" role="img" aria-label="Two rows. In a unit test the code under test talks to fakes of the database and the ticket service, and the answer is fast and deterministic. In an integration test the same code talks to a real database seeded with test data and to the real client of a QA instance of the ticket service, and the answer is slower but closer to production.">
    <defs><marker id="int-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="60" y="22">unit test</text>
    <path class="edge" d="M222 52H298" marker-end="url(#int-head)" />
    <path class="edge" d="M222 62L298 92" marker-end="url(#int-head)" />
    <path class="edge" d="M530 52H610" marker-end="url(#int-head)" />
    <g class="node node--proc"><rect x="24" y="34" width="196" height="40" rx="8" /><text x="122" y="54">code under test</text></g>
    <g class="node node--muted"><rect x="300" y="34" width="228" height="40" rx="8" /><text x="414" y="54">fake database</text></g>
    <g class="node node--muted"><rect x="300" y="84" width="228" height="40" rx="8" /><text x="414" y="104">fake ticket service</text></g>
    <g class="node node--ok"><rect x="612" y="34" width="100" height="40" rx="8" /><text x="662" y="54">ms</text></g>
    <text class="edge-label" x="60" y="152">integration test</text>
    <path class="edge" d="M222 182H298" marker-end="url(#int-head)" />
    <path class="edge" d="M530 182H610" marker-end="url(#int-head)" />
    <g class="node node--proc"><rect x="24" y="164" width="196" height="40" rx="8" /><text x="122" y="184">code under test</text></g>
    <g class="node node--call"><rect x="300" y="164" width="228" height="40" rx="8" /><text x="414" y="184">real DB, seed data</text></g>
    <g class="node node--ok"><rect x="612" y="164" width="100" height="40" rx="8" /><text x="662" y="184">seconds</text></g>
  </svg>
  <figcaption>Same code, two settings. The integration test finds mismatches between components, at the price of speed and some flakiness</figcaption>
</figure>

Integration tests are slower and flakier because real variables enter: start-up order, latency, shared state. In return they raise confidence that the parts agree. Neither kind replaces the other. The CI/CD course has the practical side: [Real dependencies]({{ site.baseurl }}{% link _cicd/09-04-real-dependencies.md %}) (Compose, Testcontainers) and [In the pipeline]({{ site.baseurl }}{% link _cicd/09-06-in-the-pipeline.md %}).

## Seed the data, never copy production

A rich test database is tempting: copy production and you get every strange real-world record for free. Do not. Everyone who can run the tests can then read that data, which breaks least privilege, and a leaked CI log or a compromised test runner becomes a data breach.

| Practice | Why |
|---|---|
| generate or hand-write **synthetic seed data** | no personal or secret data leaves production |
| rebuild the environment from the seed on every run | a known clean state means fewer flaky tests |
| use **QA or sandbox endpoints** of external services | tests do not create junk (or charges) in production |
| give tests their own low-privilege credentials | a leaked test token opens nothing real |
| keep test secrets out of the repository | tests run on many machines |
| if you must use real-shaped data, mask it irreversibly first | masking by a reversible mapping is not masking |

> **Note:** the "copy production, scrub later" shortcut fails in practice, because a scrub script only removes the fields someone remembered. Start from synthetic data and add the odd shapes you meet in real incidents as new fixtures.

## Make failures debuggable

When all unit tests pass and one integration test fails, the cause could be anywhere. Help the next reader:

- log at each boundary the test crosses (request sent, response received, row written);
- let the test verify the **externally visible result** on the other side: query the QA ticket service and check the ticket exists, rather than trusting that the call returned 200;
- keep each test independent of the others' leftovers, or one failure becomes twenty.

Integration tests also check **security behaviour across components**: the gateway rejects a token the service would have accepted, the service refuses a call from the wrong identity, an expired certificate fails closed. Add these cases deliberately, since no unit test can see them.

> **Key idea:** integration tests check what unit tests cannot, the agreement between real components, including the security rules that span them. Run them on seeded synthetic data and low-privilege test identities, never on a copy of production.
