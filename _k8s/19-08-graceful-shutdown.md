---
title: "Graceful shutdown"
order: 8
level: node-resources
summary: "How the kubelet detects a node shutdown with systemd inhibitor locks, the two grace periods, the NotReady condition, priority-based phases and the metrics."
topics: ["shutdownGracePeriod", "inhibitor lock", "critical pods", "shutdownGracePeriodByPodPriority"]
takeaways:
  - "Graceful node shutdown stays off until `shutdownGracePeriod` and `shutdownGracePeriodCriticalPods` are set; both default to `0s`."
  - "The critical-Pods period must be smaller than the total, since it is part of that time."
  - "On shutdown the node turns `Ready` false, refuses new Pods, stops regular Pods, then critical ones."
  - "`shutdownGracePeriodByPodPriority` gives each priority range its own phase; leave it empty if the simple periods are set."
  - "A cancelled shutdown does not bring back Pods that had started terminating."
---

## A node going down on purpose

Nodes get rebooted for kernel updates, resized, or turned off by an autoscaler. If a node simply disappears, its Pods die without a word and clients get errors. With **graceful node shutdown** the kubelet notices the shutdown, delays it, and stops the Pods in an orderly way: each Pod goes through its normal termination (`preStop` hook, `SIGTERM`, grace period), exactly as in the Pod shutdown lesson of the Pod lifecycle section.

The mechanism on Linux relies on **systemd inhibitor locks**: the kubelet asks systemd to hold the shutdown back for a given time. The `GracefulNodeShutdown` feature gate is beta since v1.21 and on by default, but it does nothing until you configure the periods. On Windows the same feature (`WindowsGracefulNodeShutdown`, beta since v1.34, on by default) needs the kubelet to run as a Windows service; it uses the pre-shutdown event and cannot be cancelled.

> **Note:** Debian's `unattended-upgrades` package changes the shutdown delay of logind, which stops the kubelet from taking its lock when `shutdownGracePeriod` is above 30 seconds. Make `/etc/systemd/logind.conf.d/unattended-upgrades-logind-maxdelay.conf` a symbolic link to `/dev/null` to remove that part of its configuration.

## Two periods

Both settings are in the `KubeletConfiguration`, and both default to `0s`, which means **the feature is off**. You must set both to a non-zero value.

| Field | Meaning |
|---|---|
| `shutdownGracePeriod` | how long the node delays its shutdown, in total, for regular and critical Pods together |
| `shutdownGracePeriodCriticalPods` | the part of that time reserved for critical Pods; it must be smaller than the total |

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
shutdownGracePeriod: 30s
shutdownGracePeriodCriticalPods: 10s
```

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 200" role="img" aria-label="A timeline of a graceful node shutdown with shutdownGracePeriod of 30 seconds and shutdownGracePeriodCriticalPods of 10 seconds. At time zero the shutdown begins and the node turns NotReady. From zero to 20 seconds the kubelet stops regular Pods. From 20 to 30 seconds it stops critical Pods. At 30 seconds the node powers off.">
    <g class="node node--call"><rect x="10" y="20" width="160" height="40" rx="6"/><text x="90" y="40">NotReady</text></g>
    <g class="node node--proc"><rect x="180" y="20" width="340" height="40" rx="6"/><text x="350" y="40">regular Pods stop: 20s</text></g>
    <g class="node node--ok"><rect x="530" y="20" width="160" height="40" rx="6"/><text x="610" y="40">critical: 10s</text></g>
    <path class="edge" d="M10 110 L690 110"/>
    <text class="edge-label" x="14" y="140">0s</text>
    <text class="edge-label" x="520" y="140">20s</text>
    <text class="edge-label" x="684" y="140" style="text-anchor: end">30s</text>
    <text class="edge-label" x="350" y="180">systemd delays the power-off until the 30s are over or all Pods are gone</text>
  </svg>
  <figcaption>The total delay is cut in two: the last part is kept for critical Pods</figcaption>
</figure>

What the kubelet does, in order:

1. It sets the Node condition `Ready` to false, with reason `node is shutting down`. The kube-scheduler respects it, and other schedulers should too.
2. It refuses Pods at admission, even ones already bound to the node and even Pods that tolerate `node.kubernetes.io/not-ready:NoSchedule`.
3. It terminates the regular Pods.
4. It terminates the critical Pods (those with a system priority class).

Pods that were stopped this way show the status `Terminated` in `kubectl get pods`, and `kubectl describe pod` explains why:

```
Reason:         Terminated
Message:        Pod was terminated in response to imminent node shutdown.
```

> **Note:** If the shutdown is cancelled, the node becomes `Ready` again, but Pods that had begun to terminate are not brought back. They must be scheduled again by their controllers.

## Phases by priority

Two phases can be too coarse. With `GracefulNodeShutdownBasedOnPodPriority` (beta since v1.24, on by default) you replace the two periods by a list that gives each priority range its own time and its own phase. The kubelet then stops the Pods range by range.

For priority classes with values 100000, 10000, 1000 and unset (0):

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
shutdownGracePeriodByPodPriority:
  - priority: 100000
    shutdownGracePeriodSeconds: 10
  - priority: 10000
    shutdownGracePeriodSeconds: 180
  - priority: 1000
    shutdownGracePeriodSeconds: 120
  - priority: 0
    shutdownGracePeriodSeconds: 60
```

Each entry covers the priorities from its own value up to the next higher entry:

| Pod priority | Gets |
|---|---|
| 100000 or more | 10 seconds |
| 10000 to 99999 | 180 seconds |
| 1000 to 9999 | 120 seconds |
| below 1000 (including 0) | 60 seconds |

You need not list every class. If your list has only 100000, 1000 and 0, the Pods of the 10000 class fall into the 1000 bucket. A range with no Pods is skipped at once, with no waiting. If the gate is on and the list is empty, nothing is ordered.

The list and the two simple periods exclude each other: `shutdownGracePeriodByPodPriority` must stay empty when `shutdownGracePeriod` or `shutdownGracePeriodCriticalPods` is set. The kubelet waits, at most, as long as the largest period among the priorities that really have Pods on the node.

Two kubelet metrics show when a shutdown began and ended: `graceful_shutdown_start_time_seconds` and `graceful_shutdown_end_time_seconds`.

> **Key idea:** Graceful node shutdown is off until you give the kubelet a non-zero `shutdownGracePeriod` and `shutdownGracePeriodCriticalPods`; the node then turns NotReady, refuses new Pods, and stops regular and then critical Pods inside that delay, or in priority phases if you configure them.
