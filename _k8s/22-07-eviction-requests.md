---
title: "Eviction requests"
order: 7
level: eviction
summary: "The alpha EvictionRequest API: requesters ask, responders prepare the application, a default responder falls back to API eviction, and the result is reported in conditions."
topics: ["EvictionRequest", "evictionResponders", "lifecycle.k8s.io", "EvictionRequestAPI"]
takeaways:
  - "`EvictionRequest` is alpha in v1.38 and off by default, so know it rather than depend on it."
  - "A requester names the Pod by name and UID, so a new Pod reusing the name is never evicted by mistake."
  - "Responders registered in `spec.evictionResponders` run one at a time, highest `priority` first, before the default evictor."
  - "A responder that sends no heartbeat for 20 minutes is marked `Interrupted` and the next one takes over."
  - "The default evictor falls back to API eviction, so budgets still apply; `Withdrawn` cancels a request without deleting it."
---

## What the plain eviction cannot do

The Eviction API of the previous module is one call that is allowed or refused. That is a thin tool for an application with one replica, a database that must copy its data first, or a long computation that must save a checkpoint. A PodDisruptionBudget can only say yes or no by counting healthy Pods, and a caller who is refused can only retry in a loop and guess.

The **EvictionRequest API** adds a conversation around the removal of a Pod. It is declarative and asynchronous: someone records the *intent* to remove a Pod, the application's own controller gets a chance to move or save it, and everyone can read progress and the outcome in the API.

> **Note:** This API is **alpha in v1.38** and off by default. It needs the `lifecycle.k8s.io/v1alpha1` API group enabled and the `EvictionRequestAPI` feature gate on both kube-apiserver and kube-controller-manager. Treat it as something to know about, not something to depend on yet.

## The cast

| Role | Who | Does |
|---|---|---|
| **requester** | something that wants a Pod gone: node drain tooling, a descheduler, a node autoscaler | creates one `EvictionRequest` per Pod; can withdraw it |
| **responder** | usually a controller that knows the application, such as a database operator | registers on the Pod; when it is its turn, moves or stops the application safely |
| **evictionrequest-controller** | part of the control plane | merges requests into one `Eviction` per Pod and gives each responder its turn |
| **default evictor** | `imperative-eviction.k8s.io/evictor`, in kube-controller-manager | last in line: calls the API-initiated eviction (so PDBs apply) and retries |

Two kinds are involved, and the second name is a trap: `EvictionRequest` and `Eviction` live in `lifecycle.k8s.io/v1alpha1`. The `Eviction` of the previous module is a different kind in `policy/v1`.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 152" role="img" aria-label="The eviction flow. A requester creates an EvictionRequest. The evictionrequest-controller turns requests for the same Pod into one Eviction. The Eviction hands the turn to responders in priority order: first a custom responder such as a database operator at priority 15000, then the default evictor at priority 100. When the Pod is gone, the controller sets the TargetEvicted condition and copies it back to every EvictionRequest.">
    <defs><marker id="evr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M132 30H152" marker-end="url(#evr-head)" />
    <path class="edge" d="M312 30H332" marker-end="url(#evr-head)" />
    <path class="edge" d="M582 30H602" marker-end="url(#evr-head)" />
    <path class="edge" d="M640 58L520 94" marker-end="url(#evr-head)" />
    <path class="edge" d="M700 58L672 94" marker-end="url(#evr-head)" />
    <path class="edge" d="M562 124H582" marker-end="url(#evr-head)" />
    <g class="node node--proc"><rect x="2" y="2" width="130" height="56" rx="8" /><text x="67" y="22">requester</text><text x="67" y="42">drain tool</text></g>
    <g class="node node--proc"><rect x="154" y="2" width="158" height="56" rx="8" /><text x="233" y="22">EvictionRequest</text><text x="233" y="42">one per Pod</text></g>
    <g class="node node--call"><rect x="334" y="2" width="248" height="56" rx="8" /><text x="458" y="22">evictionrequest-</text><text x="458" y="42">controller</text></g>
    <g class="node node--call"><rect x="604" y="2" width="136" height="56" rx="8" /><text x="672" y="22">Eviction</text><text x="672" y="42">one per Pod</text></g>
    <g class="node node--ok"><rect x="392" y="96" width="170" height="54" rx="8" /><text x="477" y="115">custom responder</text><text x="477" y="135">15000, first</text></g>
    <g class="node node--muted"><rect x="584" y="96" width="156" height="54" rx="8" /><text x="662" y="115">default evictor</text><text x="662" y="135">100, last</text></g>
    <text class="edge-label" x="190" y="100">TargetEvicted or Failed is</text>
    <text class="edge-label" x="190" y="122">copied to every request</text>
  </svg>
  <figcaption>Requests merge into one Eviction per Pod; responders take turns from the highest priority down</figcaption>
</figure>

## Registering a responder

A responder is declared on the Pod, normally in the Pod template of the workload:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-db-0
spec:
  evictionResponders:
    - name: postgres.example.com/operator
      priority: 15000
  containers:
    - name: db
      image: postgres:17
```

| Rule | Detail |
|---|---|
| `name` | a domain-prefixed key such as `acme.io/foo`; `*.k8s.io` and `*.kubernetes.io` are reserved |
| `priority` | 0 to 100000; the highest runs first, only one is active at a time |
| the Pod's managing controller | should use 10000, which leaves room above it for responders that prepare the application and below it for fallbacks |
| 0 to 999 | reserved for `*.k8s.io` responders |

Register a responder only on Pods you manage or fully understand.

## Asking for the eviction

The requester needs the Pod's name **and** UID. The UID stops a new Pod that happens to reuse the name from being evicted by mistake.

```yaml
apiVersion: lifecycle.k8s.io/v1alpha1
kind: EvictionRequest
metadata:
  name: drain-shop-db-0
  namespace: shop
spec:
  requester: maintenance.shop.example/drainer
  intent: Eviction
  target:
    pod:
      name: shop-db-0
      uid: 5d0c6a3e-8b1f-4e72-a3c4-9e1d2b7f6a58
```

What happens next:

1. The controller checks the target. If the Pod does not exist or the UID does not match, the request fails with the reason `EvictionInvalid`.
2. It creates an `Eviction` for the Pod, or joins the active one if another requester already asked. At most one is active per Pod. It labels the Eviction with each participant's name (value `requester` or `responder`), so you can find it with a label selector.
3. It sets the highest-priority responder to `Active`.
4. That responder works and keeps a **heartbeat** in `status.responders`. It may also set `expectedCompletionTime` and a human-readable `message`. When its part is done, it sets `completionTime`.
5. The controller then marks it `Completed` and activates the next responder, as long as the Pod still runs. If a responder sends no heartbeat for 20 minutes it is marked `Interrupted` and the next one takes over.
6. The default evictor comes last. It calls API-initiated eviction, so budgets still apply, and retries with backoff while it keeps heartbeating.

Look at it, and wait for the outcome:

```
kubectl get evictions -l maintenance.shop.example/drainer=requester -o yaml
kubectl wait --for=condition=TargetEvicted evictionrequest/drain-shop-db-0 --timeout=30m -n shop
```

The Eviction's status shows who is active (trimmed):

```yaml
apiVersion: lifecycle.k8s.io/v1alpha1
kind: Eviction
metadata:
  name: shop-db-0-eviction
status:
  requesters:
    - name: maintenance.shop.example/drainer
      intent: Eviction
  targetResponders:
    - name: postgres.example.com/operator
      priority: 15000
      state: Active
    - name: imperative-eviction.k8s.io/evictor
      priority: 100
      state: Inactive
```

### Responder states

Each responder reads its own `state` and reacts:

| State | Meaning | Responder should |
|---|---|---|
| `Inactive` | its turn has not come | do nothing |
| `Active` | it is running, or expected to start soon | work, and report progress |
| `Interrupted` | it did not start or did not heartbeat in time | stop all work; another responder may be taking over |
| `Canceled` | no requester wants the eviction any more | stop if it can, or return the application to health |
| `Completed` | it set `completionTime` | do nothing |

Responders write progress with Server-Side Apply under their own field manager, not more often than every 20 seconds, and should not use heartbeats to hold an eviction forever: to block one on purpose, use a PodDisruptionBudget.

## Outcomes

The controller sets one of two conditions to `True` on the Eviction and copies it to every request for that Pod:

| Condition | Reason | Meaning |
|---|---|---|
| `TargetEvicted` | `PodDeleted` | the Pod is gone |
| `TargetEvicted` | `PodTerminal` | the Pod reached `Succeeded` or `Failed`; the object still exists |
| `Failed` | `EvictionInvalid` | the target is not valid |
| `Failed` | `CanceledDueToNoRequesters` | every requester withdrew or deleted its request |
| `Failed` | `NoFurtherResponder` | every responder finished and the Pod is still there (a fallback; the default evictor normally retries until the Pod is gone) |

### Withdrawing

A requester that no longer wants the eviction sets the intent to `Withdrawn`:

```
kubectl patch evictionrequest drain-shop-db-0 -n shop --type=merge -p '{"spec":{"intent":"Withdrawn"}}'
```

The eviction goes on while at least one requester keeps `Eviction`. When none is left, the active responder becomes `Canceled`, and the `Failed` condition says `CanceledDueToNoRequesters`. Work already done is not undone. Prefer `Withdrawn` to deleting the request so the responders can react. After the outcome, requesters delete their requests; the Eviction is garbage collected when the last owner is gone.

## Troubleshooting

An eviction is pending in three cases:

| Cause | How to see it |
|---|---|
| a responder heartbeats forever without finishing | compare `startTime`, `heartbeatTime` and `expectedCompletionTime` in `status.responders`, and check that responder |
| a responder has crashed or never started | nothing to see in its entry; after 20 minutes without a heartbeat the controller gives the turn to the next one |
| a budget holds back the default evictor | the evictor's `message` shows the API error and how many tries it made; relax the budget as the previous module describes |

To spot blocked evictions across a cluster, watch the kube-controller-manager metric `imperative_eviction_responder_controller_failed_evictions_total`. It counts evictions where the default responder made at least three failed calls.

> **Key idea:** An EvictionRequest records the wish to remove a Pod, lets responders move or save the application in priority order (with API eviction and PDBs as the fallback), and reports progress and the result in conditions; it is alpha in v1.38 and off by default.
