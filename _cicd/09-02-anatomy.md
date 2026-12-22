---
title: "Anatomy"
order: 2
level: larger-tests
summary: "Every large test has a system under test, seed data, actions and a verdict. How to choose the system under test and keep it small."
topics: ["system under test", "hermetic", "test structure"]
takeaways:
  - "Every larger test runs five phases: get the SUT, seed data, act, verify, tear down."
  - "A SUT form trades hermeticity for fidelity, from one process up to shared staging and production."
  - "Shared staging can only test code already deployed there, so the test cannot block the deploy."
  - "Keep the SUT small: test the backend through its API, cut at third parties, and run real databases in containers."
  - "For a journey across many services, chain several small tests instead of one big one."
---

## Five phases

Almost every larger test follows the same script, whatever the tool:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 104" role="img" aria-label="Five boxes in a row connected by arrows: get the system under test, seed data, act, verify, tear down. Under each box is a short note: start it, known state, send traffic, assert or compare, even on failure.">
    <defs><marker id="anat-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M136 28H156" marker-end="url(#anat-head)" />
    <path class="edge" d="M292 28H312" marker-end="url(#anat-head)" />
    <path class="edge" d="M448 28H468" marker-end="url(#anat-head)" />
    <path class="edge" d="M604 28H624" marker-end="url(#anat-head)" />
    <g class="node node--proc"><rect x="0" y="4" width="136" height="48" rx="8" /><text x="68" y="28">get SUT</text></g>
    <g class="node node--proc"><rect x="156" y="4" width="136" height="48" rx="8" /><text x="224" y="28">seed data</text></g>
    <g class="node node--proc"><rect x="312" y="4" width="136" height="48" rx="8" /><text x="380" y="28">act</text></g>
    <g class="node node--ok"><rect x="468" y="4" width="136" height="48" rx="8" /><text x="536" y="28">verify</text></g>
    <g class="node node--muted"><rect x="624" y="4" width="136" height="48" rx="8" /><text x="692" y="28">tear down</text></g>
    <text class="edge-label" x="68" y="84">start it</text>
    <text class="edge-label" x="224" y="84">known state</text>
    <text class="edge-label" x="380" y="84">send traffic</text>
    <text class="edge-label" x="536" y="84">assert or diff</text>
    <text class="edge-label" x="692" y="84">even on failure</text>
  </svg>
  <figcaption>SUT = system under test. The first and last phases do not exist in a unit test</figcaption>
</figure>

| Phase | Question it answers |
|---|---|
| **Get the SUT** | what are we testing, and how do we start it? |
| **Seed data** | what state must exist before the test begins? |
| **Act** | what does the test do to the system? |
| **Verify** | how do we decide it worked? |
| **Tear down** | how do we leave nothing behind, so the next run starts clean? |

A test in this shape, in Python with pytest. Fixtures hide phases one and two; the test body is "act and verify":

```python
def test_order_total_includes_shipping(api, db):
    db.seed("catalog.sql")                                   # seed: known state
    r = api.post("/orders", json={"sku": "A1", "qty": 2})    # act
    assert r.status_code == 201
    order = api.get(r.headers["Location"]).json()
    assert order["total"] == 2450, (
        f"order for 2 x A1 should total 2450 cents (items + shipping), got {order['total']}"
    )                                                        # verify, with a useful message
```

## Choose the system under test

The SUT is the real thing the test talks to. Its form decides most of the test's cost, stability and realism. Judge each form on two axes that pull against each other:

- **Hermeticity:** how isolated the SUT is from anything but this test. High means little concurrency and little infrastructure flakiness.
- **Fidelity:** how much it looks like production.

| SUT form | Hermetic | Realistic | Typical tools |
|---|---|---|---|
| **One process**: the app started in the test process, doubles for the rest | very | low | framework test clients, in-memory fakes |
| **One machine**: real binaries and real databases on one host | high | medium to high | Docker Compose, Testcontainers |
| **Isolated environment**: a full copy in its own namespace or account | high | high | per-PR preview environments |
| **Shared staging** | low: other people use it | high | a long-lived test environment |
| **Production** | none | highest | probers, canary analysis |
| **Hybrid**: your service is new, its backends are shared | medium | medium | local service against staging dependencies |

The usual path as a team matures: shared staging first (cheap, no new work), then conflicts and queues for it hurt, then isolated environments per change. Shared staging has a second cost: you can only test code that is already deployed there, so the test cannot block the deploy.

> **Note:** testing in production is real, and so are its side effects. Test accounts, test videos and test orders can be found by customers and by journalists. Mark test data so it can be hidden and cleaned, and never let a test write data that a real person will see.

## Keep the SUT small

Pick a smaller SUT wherever you can without losing the thing you want to know. Three boundaries are worth cutting at:

1. **UI versus API.** UI tests are the most brittle: layouts change without behaviour changing, and pages load asynchronously. Test the backend through its public API, and test the UI against a stub of that API. Keep only a few full browser journeys across both.
2. **Third parties.** A payment provider or an e-mail service may have no test environment, may cost money per call, or may rate-limit you. Do not hit it from automated tests; that boundary is the place to cut and use a recorded or simulated double (next module).
3. **Databases.** An in-memory stand-in is small but it is a different engine: SQL dialect, locking and constraint behaviour differ. Today it is usually cheap to run the real database in a container, so do that and keep the fidelity.

When one user journey crosses many services, **chain** several small tests instead of one big one: the test for service A saves the output that the test for service B takes as input. Each test has a small SUT, and together they cover the journey.

> **Key idea:** every large test is "get the SUT, seed data, act, verify, tear down"; pick the smallest SUT that still contains the risk, and prefer real dependencies in containers over in-memory imitations.
