---
title: "Scaling behavior"
order: 3
level: autoscaling
summary: "Tuning the HPA: scaling policies, stabilization window, tolerance, scaling to zero, and the replicas-field trap when you add an HPA to an existing Deployment."
topics: ["behavior", "stabilizationWindowSeconds", "tolerance", "minReplicas: 0"]
takeaways:
  - "By default scale-up is immediate, while scale-down uses a 300-second stabilization window."
  - "Policies cap speed per `periodSeconds`; `selectPolicy` picks `Max` (default), `Min` or `Disabled`."
  - "The stabilization window picks the highest recommendation of the last N seconds, so replicas drop only if all were low."
  - "`minReplicas: 0` works only with Object or External metrics, never CPU or memory."
  - "Remove `spec.replicas` from manifests an HPA controls, or every `kubectl apply` resets the count and causes flapping."
---

## Why tune it

Metrics move all the time. An HPA that follows every wiggle adds a Pod, removes it a minute later, adds it again. This is called **flapping** (or thrashing). The `behavior` field of an `autoscaling/v2` HPA gives you separate controls for the two directions: `scaleUp` and `scaleDown`. You set only what you want to change; the rest keeps its default.

| Control | Limits | Where |
|---|---|---|
| `policies` | how **fast** replicas may change | `behavior.scaleUp` / `scaleDown` |
| `selectPolicy` | which policy wins | same |
| `stabilizationWindowSeconds` | how **far back** to look before shrinking | same |
| `tolerance` | how big a metric error is ignored | same |

## The defaults

```yaml
behavior:
  scaleDown:
    stabilizationWindowSeconds: 300
    policies:
      - type: Percent
        value: 100
        periodSeconds: 15
  scaleUp:
    stabilizationWindowSeconds: 0
    policies:
      - type: Percent
        value: 100
        periodSeconds: 15
      - type: Pods
        value: 4
        periodSeconds: 15
    selectPolicy: Max
```

In words:

- **Scale up** is immediate. Every 15 seconds the HPA may add 100% of the current replicas or 4 Pods, whichever is more.
- **Scale down** waits. It looks at the last 5 minutes of recommendations and acts on the highest. After that it may remove everything down to `minReplicas` at once.

Up is fast and down is slow because too little capacity hurts users and too much only costs money.

## Policies

Each policy has a `type` (`Pods` or `Percent`), a `value` and a `periodSeconds`, the length of the period over which the limit holds (at most 1800).

```yaml
behavior:
  scaleDown:
    policies:
      - type: Percent
        value: 10
        periodSeconds: 60
      - type: Pods
        value: 5
        periodSeconds: 60
    selectPolicy: Min
```

This removes at most 10% of the replicas or 5 Pods per minute, whichever is **fewer**.

| `selectPolicy` | Effect |
|---|---|
| `Max` (default) | use the policy that allows the biggest change |
| `Min` | use the policy that allows the smallest change |
| `Disabled` | never scale in this direction |

Example: with policies "4 Pods per minute" and "10% per minute" and the default `Max`, the percent rule wins only above 40 replicas. At 80 replicas it removes 8, at 72 it removes 8 again (7.2 rounded up), and below 40 the Pods rule takes over with 4 at a time.

To forbid scale-down entirely, set `behavior.scaleDown.selectPolicy: Disabled`.

## Stabilization window

Before the HPA acts on a recommendation, it records it. For the stabilization window it looks back at all recommendations from the last N seconds and picks the **highest**. Replicas drop only when every recent recommendation was low.

<figure class="flow" style="--w: 744px">
  <svg viewBox="0 0 744 180" role="img" aria-label="Five desired-replica recommendations from the last five minutes: 8, 6, 5, 6 and 5. The scale-down stabilization window picks the highest, 8, so the workload stays at 8 replicas even though the newest recommendation is 5.">
    <defs><marker id="beh-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="372" y="16">recommendations in the last 300 seconds, oldest first</text>
    <g class="node node--muted"><rect x="2" y="30" width="100" height="40" rx="8" /><text x="52" y="50">8</text></g>
    <g class="node node--muted"><rect x="122" y="30" width="100" height="40" rx="8" /><text x="172" y="50">6</text></g>
    <g class="node node--muted"><rect x="242" y="30" width="100" height="40" rx="8" /><text x="292" y="50">5</text></g>
    <g class="node node--muted"><rect x="362" y="30" width="100" height="40" rx="8" /><text x="412" y="50">6</text></g>
    <g class="node node--muted"><rect x="482" y="30" width="100" height="40" rx="8" /><text x="532" y="50">5 (now)</text></g>
    <path class="edge" d="M292 70V120" marker-end="url(#beh-head)" />
    <path class="edge" d="M52 70V92H292" />
    <path class="edge" d="M532 70V92H292" />
    <path class="edge" d="M172 70V92" />
    <path class="edge" d="M412 70V92" />
    <g class="node node--call"><rect x="172" y="120" width="240" height="40" rx="8" /><text x="292" y="140">highest wins: 8</text></g>
    <path class="edge" d="M412 140H470" marker-end="url(#beh-head)" />
    <g class="node node--ok"><rect x="470" y="120" width="190" height="40" rx="8" /><text x="565" y="140">stay at 8 replicas</text></g>
  </svg>
  <figcaption>The window acts like a rolling maximum, so a short dip in load does not remove Pods</figcaption>
</figure>

```yaml
behavior:
  scaleDown:
    stabilizationWindowSeconds: 60
```

The scale-down default is 300 seconds, or the value of the controller flag `--horizontal-pod-autoscaler-downscale-stabilization` if the administrator set it. The API accepts 0 to 3600 for both directions. For scale-up the default is 0.

## Tolerance

The tolerance is the part of the ratio the HPA ignores. By default it is 10% in both directions, set cluster-wide by the controller flag `--horizontal-pod-autoscaler-tolerance`. A per-HPA `tolerance` field has been stable since v1.37, so you can set it for each direction. With a memory target of 100Mi and a scale-up tolerance of 5%:

```yaml
behavior:
  scaleUp:
    tolerance: 0.05
```

the HPA considers scaling up only when memory goes above 105Mi. A smaller tolerance reacts to small changes; a larger one calms a noisy metric.

## Scaling to zero

For HPAs whose metrics are **Object** or **External**, `minReplicas` may be 0. The workload then shrinks to zero when the metric says there is no work, and grows again when it shows work. A queue consumer is the classic case.

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: worker
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: worker
  minReplicas: 0
  maxReplicas: 20
  metrics:
    - type: External
      external:
        metric:
          name: jobs_waiting
        target:
          type: AverageValue
          averageValue: "5"
```

Rules:

- It is **not** available for CPU or memory, because a Pod that does not run has no usage to measure. The API server rejects `minReplicas: 0` unless at least one Object or External metric is set.
- It is a beta feature since v1.37, controlled by the `HPAScaleToZero` feature gate, and **on by default**. The gate must be on in both the API server and the controller manager.
- While the HPA holds a workload at zero, it sets the `ScaledToZero` condition to `True` on itself. When the workload comes back the condition becomes `False` with reason `NotScaledToZero`. This is how the HPA tells its own scale-to-zero from a workload you set to 0 by hand.

## Pausing an HPA

Set the target's replica count to 0 by hand while the HPA's `minReplicas` is above 0. The HPA then stops adjusting the target and sets its `ScalingActive` condition to `false`. It resumes when you raise the target's replicas again or lower the HPA's minimum. It is a quick maintenance switch that needs no change to the HPA.

## The replicas trap

If a Deployment manifest has `spec.replicas: 3` and an HPA has scaled it to 8, the next `kubectl apply -f deployment.yaml` sets it back to 3, and the HPA then moves it again. Result: flapping on every deploy.

So **remove `spec.replicas` from manifests of workloads that an HPA controls**. A missing field defaults to 1, so do the migration carefully, or the next apply drops the workload to one Pod:

- With client-side apply (the default), run `kubectl apply edit-last-applied deployment/web` first and delete `spec.replicas` in the editor. Saving applies the change without altering the Pod count. Then remove the field from the manifest in Git.
- With server-side apply, hand the `replicas` field over to the HPA's field manager by following the ownership-transfer procedure in the server-side apply docs.

> **Note:** If your GitOps tool shows the Deployment as out of sync because the HPA changed `replicas`, the cause is the same trap. Drop the field from the manifest.

> **Key idea:** The HPA scales up fast and down slowly. Policies cap the speed, the stabilization window remembers the highest recent recommendation, and tolerance ignores small errors. Never keep `replicas` in a manifest an HPA controls.
