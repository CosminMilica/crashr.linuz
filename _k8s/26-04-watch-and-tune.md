---
title: "Watch & tune"
order: 4
level: api-operations
summary: "Telling an APF rejection from a slow control plane with the flowcontrol metrics, then fixing it by changing the clients first and the settings second."
topics: ["apiserver_flowcontrol metrics", "429", "list pagination", "tuning"]
takeaways:
  - "Read `apiserver_flowcontrol_rejected_requests_total` by schema, level and `reason` before changing any setting."
  - "One outlier flow in the queue-length histogram means a user or namespace is flooding; all queues long means the level needs seats."
  - "Fix clients first: paginate lists, prefer `watch` to repeated lists, and have controllers use informers with exponential backoff."
  - "Rejections across several levels with no workload change point at a slow etcd or webhook, not at APF settings."
  - "To give a level more seats, raise its `nominalConcurrencyShares` or competitors' `lendablePercent`; a new level takes from all."
---

## Is APF the problem?

A client sees HTTP 429 or slow calls. Before you touch any setting, find out whether APF is rejecting requests, and why. The API server exports metrics about every level and schema; they all begin with `apiserver_flowcontrol_`.

| Metric | Type | Tells you |
|---|---|---|
| `rejected_requests_total` | counter | rejections by `flow_schema`, `priority_level` and `reason` |
| `dispatched_requests_total` | counter | requests that began executing |
| `current_inqueue_requests` | gauge | requests waiting right now |
| `current_executing_requests` | gauge | requests running right now |
| `current_executing_seats` | gauge | seats in use right now |
| `request_wait_duration_seconds` | histogram | time spent in a queue |
| `nominal_limit_seats` | gauge | each level's nominal seat limit |
| `priority_level_seat_utilization` | histogram | seats used as a fraction of the limit (alpha metric) |

The `reason` label of a rejection is one of these four.

| `reason` | Meaning |
|---|---|
| `queue-full` | too many requests were already queued |
| `concurrency-limit` | the level is set to `Reject` rather than queue |
| `time-out` | the request waited in its queue until its limit expired |
| `cancelled` | the request was removed from the queue before it was run |

Add the histograms of all FlowSchemas of one level to get the level's picture. The shape of the evidence tells you what to do.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 704 214" role="img" aria-label="Decision flow. Clients see 429 or slow calls. Check the rejected requests metric by flow schema and priority level. If one flow schema stands out, isolate it with its own schema and a small level, or fix the client. If every queue of a level is long, raise that level's shares or make others lend. If many levels reject without a change in workload, the control plane itself is slow, so fix its latency.">
    <defs><marker id="k26d-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 100H251" marker-end="url(#k26d-head)" />
    <path class="edge" d="M431 85L471 40" marker-end="url(#k26d-head)" />
    <path class="edge" d="M431 100H471" marker-end="url(#k26d-head)" />
    <path class="edge" d="M431 115L471 165" marker-end="url(#k26d-head)" />
    <g class="node node--muted"><rect x="1" y="75" width="210" height="50" rx="8" /><text x="106" y="95">429s or slow calls</text><text x="106" y="113">seen by clients</text></g>
    <g class="node node--call"><rect x="251" y="75" width="180" height="50" rx="8" /><text x="341" y="95">rejected_requests</text><text x="341" y="113">by schema, level</text></g>
    <g class="node node--proc"><rect x="471" y="15" width="228" height="50" rx="8" /><text x="585" y="35">one flow stands out</text><text x="585" y="53">isolate or fix client</text></g>
    <g class="node node--proc"><rect x="471" y="75" width="228" height="50" rx="8" /><text x="585" y="95">one level is full</text><text x="585" y="113">more shares, lending</text></g>
    <g class="node node--ok"><rect x="471" y="145" width="228" height="50" rx="8" /><text x="585" y="165">many levels reject</text><text x="585" y="183">fix latency first</text></g>
  </svg>
  <figcaption>Read the metric first; the pattern points to the fix</figcaption>
</figure>

An outlier in the queue-length histogram `request_queue_length_after_enqueue` means a single flow, one user or one namespace, is flooding the server and being throttled. If all queues of one level are longer than in other levels, that level needs more seats.

## Fix the clients first

Fewer seats needed means fewer queues. Often the best cure is in the workload.

- Send fewer requests. Fewer in a period needs fewer seats at once.
- Do not run many expensive requests at the same moment. A `list` takes seats in proportion to the object count, so use pagination, which makes each request smaller and shorter.
- Prefer a `watch` over repeated lists. A watch holds seats only for its first burst. Streaming lists (since 1.27) make that burst as heavy as a list, though again only at the start.
- Controllers should use informers and back off exponentially after a failed request. APF is designed around clients that behave like that.

> **Note:** Queuing is caused by more requests or by slower ones. If requests that usually take 1 second start taking 60, each holds its seat 60 times longer, and APF will queue and reject even with an unchanged load. Rejections across several levels with no change in the workload point at the control plane (a slow etcd, a slow webhook), not at the APF settings.

## Then change the settings

| Goal | Option |
|---|---|
| more seats overall | raise `--max-requests-inflight` and `--max-mutating-requests-inflight`, or run more API server replicas behind a balancer that spreads the load |
| more seats for one kind of request | a new FlowSchema that sends it to a level with more shares (for example from `global-default` to `workload-low`) |
| more seats for one existing level | raise its `nominalConcurrencyShares`, or raise `lendablePercent` on the levels that compete with it |
| shield everybody else from an expensive caller | a FlowSchema for that caller, ahead of the general one, pointing to a level with few shares |

Remember two side effects. A brand-new level takes seats from every other level. And to edit one of the suggested objects for good, you must first set its `apf.kubernetes.io/autoupdate-spec` annotation to `false`.

## Look at what you have

```bash
kubectl get flowschemas
kubectl get prioritylevelconfigurations
```

Both are ordinary objects, so `-o yaml` shows their spec and the conditions in their status. A schema whose level does not exist appears there as invalid.

> **Key idea:** Read `apiserver_flowcontrol_rejected_requests_total` by schema and level before changing anything. Cure a single heavy flow by fixing or isolating that client, give a full level more shares, and treat rejections everywhere as a slow control plane, not an APF setting.
