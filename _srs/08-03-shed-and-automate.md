---
title: "Shed & automate"
order: 3
level: resilience
summary: "Load shedding, throttling and automated responses: how a server protects its core under load, and how to keep automation from making things worse."
topics: ["load shedding", "throttling", "fail open", "change budget"]
takeaways:
  - "An overloaded server serving everything ends up serving nothing; a crash removes all capacity and moves load to neighbours."
  - "Load shedding answers excess requests at once with 429 or 503, and throttling delays them; rank requests by priority and cost."
  - "Shed before 100% utilisation, and let the server decide from its own measurements, since an outside signal can be faked."
  - "Write down a non-negotiable security floor; checks must not fail open under load, but can swap to a cheaper, stricter check."
  - "Never let automation cut the recovery path; bound it with a change budget and do not auto-undo manual decisions."
---

## Shed instead of crash

An overloaded server that tries to serve everything ends up serving nothing: queues grow, timeouts fire, clients retry, and the process falls over. A crash is the worst answer, because it removes **all** of the capacity, and the load moves to the neighbours, which then fall over too.

Two automatic tools keep a server standing:

| Tool | What the server does | Effect |
|---|---|---|
| **load shedding** | answers excess requests at once with an error (HTTP 429 or 503, gRPC `UNAVAILABLE` or `RESOURCE_EXHAUSTED`) | stabilises the server at its maximum useful load |
| **throttling** | delays work or responses, for example until close to the client's deadline | slows well-behaved clients so they send fewer new requests |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 194" role="img" aria-label="A request arrives and is classified by priority and cost. Using current utilization, the server then decides: serve it, delay it (throttle), or reject it at once (shed). Security-critical and cheap requests are served first; low-priority costly ones are shed first.">
    <defs><marker id="shed-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 95H198" marker-end="url(#shed-head)" />
    <path class="edge" d="M361 80L478 32" marker-end="url(#shed-head)" />
    <path class="edge" d="M361 95H478" marker-end="url(#shed-head)" />
    <path class="edge" d="M361 110L478 158" marker-end="url(#shed-head)" />
    <text class="edge-label" x="395" y="40">idle</text>
    <text class="edge-label" x="425" y="86">busy</text>
    <text class="edge-label" x="395" y="160">full</text>
    <g class="node node--muted"><rect x="1" y="73" width="130" height="44" rx="8" /><text x="66" y="95">request</text></g>
    <g class="node node--proc"><rect x="200" y="60" width="160" height="70" rx="8" /><text x="280" y="82">priority</text><text x="280" y="106">+ cost</text></g>
    <g class="node node--ok"><rect x="480" y="10" width="270" height="44" rx="8" /><text x="615" y="32">serve it</text></g>
    <g class="node node--call"><rect x="480" y="73" width="270" height="44" rx="8" /><text x="615" y="95">delay (throttle)</text></g>
    <g class="node node--muted"><rect x="480" y="136" width="270" height="44" rx="8" /><text x="615" y="158">reject (shed)</text></g>
  </svg>
  <figcaption>The more loaded the server, the more of the low-priority, high-cost traffic goes to the right-hand boxes first</figcaption>
</figure>

To shed sensibly the server needs two numbers per request:

- **Priority**: security-critical paths (login, token refresh, audit logging) rank high. Interactive traffic ranks above batch jobs and health reports.
- **Cost**: measured or estimated in the same units as server load, usually CPU and sometimes memory. Estimating it must be cheap, or the estimate becomes the load.

A policy then says how much of each class to refuse at each utilisation level. Shed *before* 100%: waiting until the queue is full leaves nothing to run the high-priority work. Modern proxies and gateways (Envoy, NGINX, cloud load balancers) have rate limits and concurrency limits built in. The client side of this, retries and backoff, is in the Denial of service section.

### Self-reported health

A server should decide to go into full shed mode from what it measures about itself. If the signal comes from outside, an attacker who can fake it can turn a whole fleet off. Record each degradation level and each shed or throttle decision as a metric: you need it to see how much capacity is left, to spot bugs or attacks, and to review afterwards whether the mechanism worked.

## Fail open or fail closed

When a system cannot be sure of something, it must choose:

| Choice | Behaviour | Example if the ACL file will not load | Good when |
|---|---|---|---|
| fail open ("fail safe") | keep serving | everyone allowed | availability matters most and the data is not sensitive: a street light stays on |
| fail closed ("fail secure") | refuse | everyone denied | confidentiality or integrity matters most: a vault door stays shut |

There is no general winner. Each organisation first writes down its **non-negotiable security floor**, then makes the security-critical paths as reliable as possible. For example, tag security RPC traffic so the network does not drop it first, and protect those servers from CPU starvation by the scheduler.

> **Note:** security checks must not fail open under load, or a flood alone defeats them. But they can still degrade in a controlled way: replace a failing costly check with a cheaper, *stricter* one. Then attacking the normal check gains the attacker nothing.

## Keep a human in the loop

Automation reacts faster than people, but it only knows the cases someone predicted, and its own bugs can cause outages. So design a place for humans:

1. **Never let automation cut the recovery path.** A flood or a shed policy must not stop responders from getting a shell, a console or the status page. Keep low-dependency alternatives and test them (see the Failure domains and redundancy module).
2. **Limit the size and scope of automatic changes.** One server shedding all requests is too big; all servers shedding some is too wide. Use a **change budget**: automation may adjust things up to a limit, and when the budget is used up, a person must renew it or take another decision.
3. **No auto-undo of manual decisions.** Automation may un-throttle what it throttled. It must not override an operator's manual failover or drain: that host may be quarantined for a security reason.

> **Key idea:** protect the core by shedding and throttling low-value work early, ranked by priority and cost; never let a security check fail open because of load; and bound automation with budgets and a human override that it cannot disable.
