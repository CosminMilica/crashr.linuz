---
title: "Priority levels"
order: 2
level: api-operations
summary: "PriorityLevelConfiguration: how the server's seats are split by shares, lent and borrowed, queued or rejected, and the default levels every cluster has."
topics: ["PriorityLevelConfiguration", "nominalConcurrencyShares", "queuing", "lendablePercent"]
takeaways:
  - "A level gets `nominalConcurrencyShares`, not seats, and its limit is the server total times its share of all shares."
  - "`limitResponse` of `Queue` holds the excess while `Reject` answers HTTP 429 at once."
  - "`lendablePercent` and `borrowingLimitPercent` let idle levels lend seats; raising one level's shares takes seats from all others."
  - "One flow can have at most `handSize` times `queueLengthLimit` requests queued, and `queues: 1` turns fairness off."
  - "Edited suggested objects are overwritten unless `apf.kubernetes.io/autoupdate-spec` is `false`; never copy `true` to your own."
---

## A budget split by shares

A **PriorityLevelConfiguration** describes one priority level. You never give it an absolute number of seats. You give it **shares**, and the server divides its own total among all levels in proportion.

The server's total is the sum of `--max-requests-inflight` and `--max-mutating-requests-inflight`. With APF on, reads and writes are no longer counted apart: if you want them handled differently, write separate FlowSchemas for the read verbs and the write verbs.

The level's nominal limit is the server total times its shares, divided by the sum of all shares, rounded up. For example, with 600 seats and three levels holding 30, 30 and 40 shares, the limits are 180, 180 and 240 seats. Restart the API server with a different flag value and every level grows or shrinks by the same fraction.

## What a level can say

```yaml
apiVersion: flowcontrol.apiserver.k8s.io/v1
kind: PriorityLevelConfiguration
metadata:
  name: reports-low
spec:
  type: Limited
  limited:
    nominalConcurrencyShares: 5
    lendablePercent: 50
    borrowingLimitPercent: 100
    limitResponse:
      type: Queue
      queuing:
        queues: 16
        handSize: 4
        queueLengthLimit: 20
```

| Field | Meaning | Default |
|---|---|---|
| `type` | `Limited` is subject to a limit; `Exempt` is never queued and takes nothing from the others | required |
| `nominalConcurrencyShares` | the level's weight when seats are divided; `0` builds a "jail" level for requests you want to hold back | 30 |
| `lendablePercent` | the part of its nominal seats that other levels may borrow when this level is idle | 0 |
| `borrowingLimitPercent` | the most this level may borrow, as a percent of its own nominal limit (it can be over 100); unset means no limit | unset |
| `limitResponse.type` | `Queue` holds the excess; `Reject` answers it at once with HTTP 429 | required |
| `queues` | how many queues the level has, on each API server | 64 |
| `handSize` | how many queues a flow is dealt; must be at most `queues` and should be much smaller | 8 |
| `queueLengthLimit` | the most requests waiting in one queue; more are rejected | 50 |

## Lending and borrowing

Nominal limits are not walls. The server revisits them periodically. A level that is nearly idle can lend the part marked by `lendablePercent`, and a busy level can borrow it, up to its own `borrowingLimitPercent`. A level that sees demand again takes its seats back at the next adjustment. The effective limit therefore lies between the nominal limit minus what it may lend and the nominal limit plus what it may borrow.

Raising shares on one level takes seats from every other level, because the pie is fixed. Making the others more lendable is the gentler option: it gives the busy level room without cutting any guaranteed minimum.

## Tuning the queue

| To get | Change | Cost |
|---|---|---|
| fewer collisions between flows | more `queues` | more memory |
| bigger bursts without rejections | longer `queueLengthLimit` | longer waits, more memory |
| a different spread | `handSize` | see below |

A larger `handSize` makes two flows less likely to collide, but lets a few flows take more of the level and lengthens the worst wait. The most requests that one flow can have queued is `handSize` times `queueLengthLimit`. A `queues` value of `1` turns the fairness off, so the distinguisher no longer matters, though requests can still wait.

`Reject` suits a level that you would rather shed than delay, such as the catch-all. `Queue` suits traffic that retries slowly or tolerates a short wait.

## The levels you already have

Every API server keeps two kinds of objects. The four **mandatory** ones are built-in guard rails. The **suggested** ones are a sensible starting configuration.

<figure class="stack">
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Mandatory</span><span class="stack-mode">cannot be given a spec that breaks the guard rails</span></div>
    <ul>
      <li><code>exempt</code>: not limited at all; the <code>system:masters</code> group lands here.</li>
      <li><code>catch-all</code>: every request gets some classification; tiny share, no queue, so do not rely on it.</li>
    </ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Suggested</span><span class="stack-mode">six levels, from the most to the least protected</span></div>
    <ul>
      <li><code>node-high</code>: health updates from nodes.</li>
      <li><code>system</code>: other requests from the kubelets (the <code>system:nodes</code> group).</li>
      <li><code>leader-election</code>: lease and similar requests of the built-in controllers and the scheduler.</li>
      <li><code>workload-high</code>: the other requests of the built-in controllers.</li>
      <li><code>workload-low</code>: any other service account, which means most controllers that run in pods.</li>
      <li><code>global-default</code>: everything else, such as <code>kubectl</code> run by ordinary users.</li>
    </ul>
  </div>
</figure>

Leader election has its own level on purpose. If a controller loses its lease it restarts, and the restart re-reads everything, which is expensive traffic. Protecting the lease stops one overload from becoming a bigger one.

Requests from a pod's service account land in `workload-low`, so a badly behaved operator in a pod competes with other pods, not with the control plane.

## Who keeps these objects tidy

Each API server checks the mandatory and suggested objects once at start and then once a minute, and an API server of a different version may have a different opinion. During a rolling upgrade of the control plane, you may see these objects change back and forth until all servers run the same version.

- A mandatory object is recreated if missing, and its spec must match the guard rails.
- A suggested object that you delete comes back. To switch one off, keep it and give it a spec with minimal effect.
- A suggested object that you edit is overwritten on the next pass, unless the object is yours. It is yours when the annotation `apf.kubernetes.io/autoupdate-spec` is `false`. If there is no annotation, the server treats it as yours once `metadata.generation` is above 1.

To take over a suggested object on purpose, set the annotation yourself:

```bash
kubectl annotate prioritylevelconfiguration workload-low apf.kubernetes.io/autoupdate-spec=false --overwrite
```

> **Note:** An object that is neither mandatory nor suggested, but carries `autoupdate-spec=true`, is deleted by the maintenance pass. Never copy that annotation into your own objects.

> **Key idea:** A priority level is a share of the server's seats plus a rule for what to do with the excess: queue it with fair queues, or reject it. Shares can be lent and borrowed, and the built-in levels protect nodes, leader election and controllers from everything else.
