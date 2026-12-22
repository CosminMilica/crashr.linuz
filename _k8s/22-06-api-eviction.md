---
title: "API eviction"
order: 6
level: eviction
summary: "The Eviction subresource: how a client asks the API server to remove a Pod politely, what 200, 429 and 500 mean, how to unstick it, and a map of every way a Pod gets removed."
topics: ["Eviction API", "429", "PodDisruptionBudget", "kubectl drain"]
takeaways:
  - "API eviction posts an `Eviction` to the Pod's `eviction` subresource, a delete with a PodDisruptionBudget check in front."
  - "`200` means the Pod is going, `429` means a budget refuses for now so retry, and `500` means misconfigured budgets."
  - "A Pod that no budget selects is always allowed, and priority plays no part in the decision."
  - "When every try fails, pause the automation and fix the app; `kubectl delete pod` bypasses the budget, so use it knowingly."
  - "Only API eviction and preemption (best effort) consider budgets; node-pressure, taint eviction and plain delete ignore them."
---

## A polite delete

You can remove a Pod with a plain `DELETE`. **API-initiated eviction** is the same thing with a check in front: the client posts an `Eviction` object to the Pod's `eviction` subresource, and the API server decides whether removing the Pod is allowed. Think of it as a policy-controlled delete.

The tool you will meet most is `kubectl drain`, which evicts every Pod on a node one by one (the Pod lifecycle section explains drains and PodDisruptionBudgets). Cluster autoscalers and upgrade tools use the same call. You can also make it yourself from a client library, or from any HTTP client:

```yaml
apiVersion: policy/v1
kind: Eviction
metadata:
  name: checkout-6d5f8c7b9-x2x4q
  namespace: shop
```

This is POSTed (as JSON or YAML) to `/api/v1/namespaces/shop/pods/checkout-6d5f8c7b9-x2x4q/eviction`. The name is the Pod's name; there is nothing else to fill in.

## The answer

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 152" role="img" aria-label="A client posts an Eviction to the pods eviction subresource. The API server checks any PodDisruptionBudget and answers with one of three codes. 200 OK: the Pod is given a deletion time and stopped gracefully. 429 Too Many Requests: a budget refuses for now, so the client retries later. 500 Internal Server Error: a setup problem such as two budgets selecting the same Pod.">
    <defs><marker id="evi-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M152 72H192" marker-end="url(#evi-head)" />
    <path class="edge" d="M362 56L394 24" marker-end="url(#evi-head)" />
    <path class="edge" d="M362 72H394" marker-end="url(#evi-head)" />
    <path class="edge" d="M362 88L394 120" marker-end="url(#evi-head)" />
    <g class="node node--proc"><rect x="2" y="52" width="150" height="40" rx="8" /><text x="77" y="72">POST /eviction</text></g>
    <g class="node node--call"><rect x="194" y="52" width="168" height="40" rx="8" /><text x="278" y="72">API server + PDB</text></g>
    <g class="node node--ok"><rect x="396" y="4" width="342" height="40" rx="8" /><text x="567" y="24">200: Pod gets a deletion time</text></g>
    <g class="node node--muted"><rect x="396" y="52" width="342" height="40" rx="8" /><text x="567" y="72">429: budget says not now</text></g>
    <g class="node node--muted"><rect x="396" y="100" width="342" height="40" rx="8" /><text x="567" y="120">500: bad setup, two budgets</text></g>
  </svg>
  <figcaption>One request, three answers: allowed, retry later, or fix your configuration</figcaption>
</figure>

| Code | Meaning | What to do |
|---|---|---|
| `200 OK` | allowed; the API server deletes the Pod as with a `DELETE` | nothing |
| `429 Too Many Requests` | a PodDisruptionBudget refuses for now (or you were rate limited) | retry later |
| `500 Internal Server Error` | the eviction is not allowed because of a misconfiguration, such as several PodDisruptionBudgets selecting the same Pod | fix the budgets |

A Pod that no budget selects is always allowed: the API server answers `200`.

After a `200`:

1. the Pod gets a `deletionTimestamp` and the grace period from its spec
2. the kubelet on the node sees it and shuts the Pod down gracefully (the shutdown sequence of the Pod lifecycle section)
3. the control plane removes the Pod from EndpointSlices, so it stops receiving traffic
4. when the grace period ends, the kubelet kills whatever is left
5. the kubelet tells the API server, which deletes the Pod object

The Pod carries a `DisruptionTarget` condition with the reason `EvictionByEvictionAPI`, which tells tools and people why it is going away.

## When it gets stuck

Sometimes every attempt returns `429` or `500`, and nobody can intervene automatically:

- a ReplicaSet creates Pods for the app, but the new ones never become `Ready`, so the budget never has room
- the last evicted Pod has a very long grace period

Your options:

- pause or stop the automated process that keeps evicting (such as a drain), look at why the app is unhealthy, and restart the process afterwards
- wait a while, then delete the Pod directly with `kubectl delete pod`; a plain delete does not ask the budget

> **Note:** A direct delete takes the protection off. Do it only when you know the application can take the loss; the budget exists because someone decided it could not.

## Every way a Pod can be removed

This section described several removers. Compare them:

| Remover | Triggered by | Respects PDB | Respects Pod grace period | Looks at priority |
|---|---|---|---|---|
| scheduler preemption | a pending higher-priority Pod | best effort | yes | yes: only lower-priority victims |
| node-pressure eviction | a kubelet threshold | no | soft: capped; hard: none | yes, after usage over requests |
| API-initiated eviction | a client such as `kubectl drain` | yes | yes | no |
| plain delete | a user or controller | no | yes | no |
| taint-based eviction | a `NoExecute` taint the Pod does not tolerate | no | yes | no |

> **Key idea:** An API-initiated eviction is a delete with a budget check: `200` means the Pod is going, `429` means try again, `500` means a budget is misconfigured; it never looks at priority, and a plain delete is the way around a stuck one.
