---
title: "Diagnose"
order: 4
level: troubleshooting
summary: "Narrow the cause with a reproducible test, divide the request path, ask what, where and why, and check what changed last."
topics: ["diagnose", "bisection", "changes", "dependencies"]
takeaways:
  - "Shrink the problem with a known request: one fixed input with a known good answer, replayed against staging or a single pod."
  - "Bisect the request path with per-hop client metrics, testing the middle first."
  - "If the caller sees 5 s and the callee 200 ms, the time is lost between them: DNS, pools, proxies, retries or timeouts."
  - "Ask what it is doing, where the time goes, and why, until you reach a line of code or config."
  - "Always list what changed last (release, flag, dependency, traffic, platform) and draw it as annotations on the board."
---

## Simplify and reduce

Examine gave you facts. Diagnose turns them into a short list of causes. The cheapest way to cut that list is a **known request**: one fixed input with a known good answer, sent at each step of the path.

- A synthetic probe or a recorded request that you replay against staging or a single pod.
- The same request sent with a trace header, so the trace shows every hop it touched.
- A small script that calls one dependency directly, with the same credentials the service uses.

A reproducible case is worth more than any dashboard. It lets you try risky ideas outside production and tells you at once when the fault is gone.

## Divide and conquer

<figure class="flow" style="--w: 756px">
  <svg viewBox="-2 -2 756 73" role="img" aria-label="A request path with four hops: edge, checkout, payments-gateway and a card API. The edge to checkout hop is healthy. The checkout to payments-gateway hop shows 9 percent errors and 5 second latency. The last hop has not been tested yet.">
    <defs><marker id="o1304-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M61 46H170" marker-end="url(#o1304-arrow)" />
    <text class="edge-label" x="116" y="16" >2xx</text>
    <path class="edge" d="M267 46H376" marker-end="url(#o1304-arrow)" />
    <text class="edge-label" x="322" y="16" >5xx 9%, 5 s</text>
    <path class="edge" d="M545 46H654" marker-end="url(#o1304-arrow)" />
    <text class="edge-label" x="600" y="16" >not yet tested</text>
    <g class="node node--ok"><rect x="1" y="24" width="60" height="44" rx="8" /><text x="31" y="46">edge</text></g>
    <g class="node node--ok"><rect x="171" y="24" width="96" height="44" rx="8" /><text x="219" y="46">checkout</text></g>
    <g class="node node--call"><rect x="377" y="24" width="168" height="44" rx="8" /><text x="461" y="46">payments-gateway</text></g>
    <g class="node node--muted"><rect x="655" y="24" width="96" height="44" rx="8" /><text x="703" y="46">card API</text></g>
  </svg>
  <figcaption>Bisect the path: find the first hop where the numbers go bad, then test only the half behind it</figcaption>
</figure>

A request crosses a chain of components. Instead of reading every service, split the chain and test the middle. The client-side metrics of each service give you the numbers per hop, because they are labelled with the peer they call:

```promql
sum by (server_address)
  (rate(http_client_request_duration_seconds_count{job="checkout",http_response_status_code=~"5.."}[5m]))

histogram_quantile(0.99, sum by (server_address, le)
  (rate(http_client_request_duration_seconds_bucket{job="checkout"}[5m])))
```

If errors and latency are only on the calls to `payments-gateway`, the front half of the path is cleared. Repeat inside the bad half: look at the metrics of `payments-gateway` itself, then at its own client calls. The [service graph](https://grafana.com/docs/grafana/latest/explore/trace-integration/) that Grafana can draw from traces gives the same view as a picture. With many hops, bisect: test the middle first, not the ends.

Note the gap between two views of the same hop. If `checkout` sees 5 s and `payments-gateway` sees 200 ms, the time is lost *between* them: DNS, connection pools, a proxy, retries or timeouts. That is itself a finding.

## Ask what, where, why

A broken system is usually still doing *something*, just not what you want. Ask the three questions in turn, and stop when the answer is a code or config line:

| Question | Example answer | Tool |
|---|---|---|
| What is it doing? | 9% of pay calls wait 5 s, then fail | RED board, trace |
| Where is the time or the output going? | in the client span to the gateway, before the request is sent | trace waterfall |
| Why? | every connection of the pool is busy; new calls queue until the timeout | pool metric, logs, profile |

The *why* often needs a [profile]({{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %}) or a resource view. Check saturation as in the [USE method]({{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}): is a pool, a queue or a CPU quota full?

```promql
sum(rate(container_cpu_cfs_throttled_periods_total{pod=~"checkout-.*"}[5m]))
/ sum(rate(container_cpu_cfs_periods_total{pod=~"checkout-.*"}[5m]))
```

This is the share of CPU periods in which the pods were throttled by their limit. A high value on a slow service is a lead, but first ask whether the code wastes CPU before you raise any limit.

## What touched it last

A stable system stays stable until something changes. List the changes in the window before the symptom started:

| Change | Where to see it |
|---|---|
| New release | `service_version` label, deploy annotation, the CD tool's history |
| Config or feature-flag change | the config repo log, the flag audit trail |
| Dependency change | the other team's release notes and their own dashboards |
| Traffic shape | request rate and mix per route, a new client, a bot |
| Platform | node or cluster upgrades, certificate expiry, quota limits |

Make this a graph, not a memory. Draw deploys as annotations on the RED board, or query the generation counter of the Deployment:

```promql
changes(kube_deployment_status_observed_generation{deployment="checkout"}[1h])
```

With GitOps, the commit that changed the cluster is the change record; see [notifications]({{ site.baseurl }}{% link _gitops/10-03-notifications.md %}). Treat the result as a lead: a deploy at the same minute is likely, but still test it (next module).

> **Note:** several causes can add up. A release that is only a little slower plus a dependency that is a little busier can break a path that each change alone would not.

> **Key idea:** shrink the problem with a known request, bisect the request path using per-hop numbers, ask what, where and why until you reach a line of code or config, and always check what changed last.
