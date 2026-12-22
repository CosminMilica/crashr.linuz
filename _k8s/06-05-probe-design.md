---
title: "Probe design"
order: 5
level: pod-lifecycle
summary: "How to choose probe endpoints and numbers so probes help instead of hurt: slow starts, cascading restarts, the common mistakes and a decision table."
topics: ["startupProbe", "liveness pitfalls", "failureThreshold", "health endpoints"]
takeaways:
  - "Liveness checks only the process itself, never the database or other services, or one outage restarts every Pod."
  - "Readiness checks what this Pod needs to serve its own requests, not a chain of remote services."
  - "Use different endpoints for liveness and readiness, and make liveness more patient with a higher `failureThreshold`."
  - "For slow starters add a startup probe with a high `failureThreshold` instead of raising liveness `initialDelaySeconds`."
  - "Without a readiness probe a Deployment gets traffic at process start, and a rolling update can replace every Pod too early."
---

## Probes can make an outage worse

A probe is automation that kills containers or pulls Pods out of rotation. When it is wrong, it does that to healthy Pods. Most probe incidents have the same shape: a check that is too eager, too broad, or too tight for the real start-up time.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="Two ways to react when the database is slow. Top, a liveness probe that checks the database: all Pods fail it, all are restarted, and the outage grows. Bottom, a liveness probe that only checks the process, with a readiness probe for traffic: Pods stay up and recover when the database does.">
    <defs><marker id="dsg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="370" y="14">liveness checks the database</text>
    <path class="edge" d="M162 50H192" marker-end="url(#dsg-head)" />
    <path class="edge" d="M372 50H402" marker-end="url(#dsg-head)" />
    <path class="edge" d="M582 50H612" marker-end="url(#dsg-head)" />
    <g class="node node--muted"><rect x="2" y="30" width="160" height="40" rx="8" /><text x="82" y="50">database slow</text></g>
    <g class="node node--call"><rect x="192" y="30" width="180" height="40" rx="8" /><text x="282" y="50">liveness fails</text></g>
    <g class="node node--call"><rect x="402" y="30" width="180" height="40" rx="8" /><text x="492" y="50">all Pods restart</text></g>
    <g class="node node--call"><rect x="612" y="30" width="128" height="40" rx="8" /><text x="676" y="50">worse</text></g>
    <text class="edge-label" x="370" y="124">liveness checks only the process</text>
    <path class="edge" d="M162 160H192" marker-end="url(#dsg-head)" />
    <path class="edge" d="M372 160H402" marker-end="url(#dsg-head)" />
    <path class="edge" d="M582 160H612" marker-end="url(#dsg-head)" />
    <g class="node node--muted"><rect x="2" y="140" width="160" height="40" rx="8" /><text x="82" y="160">database slow</text></g>
    <g class="node node--proc"><rect x="192" y="140" width="180" height="40" rx="8" /><text x="282" y="160">liveness passes</text></g>
    <g class="node node--proc"><rect x="402" y="140" width="180" height="40" rx="8" /><text x="492" y="160">Pods stay up</text></g>
    <g class="node node--ok"><rect x="612" y="140" width="128" height="40" rx="8" /><text x="676" y="160">recovers</text></g>
  </svg>
  <figcaption>Liveness should ask "is this process hopelessly stuck?", never "are my dependencies fine?"</figcaption>
</figure>

## Rules of thumb for each probe

| Probe | Check | Do not check |
|---|---|---|
| Liveness | the process itself: its main loop is alive and can answer a trivial request | the database, other services, queues, the network outside the Pod |
| Readiness | what this Pod needs to serve **its own** requests: warm caches loaded, listener open, a connection pool to its own database | a chain of remote services; if three services call each other, one slow service makes all three unready at once |
| Startup | the same thing liveness checks, with a patient threshold | anything that is not an "up" signal |

More points:

1. **Use different endpoints** for liveness and readiness (for example `/livez` and `/readyz`). Readiness may fail on purpose, for instance when the app is draining or temporarily overloaded; liveness must not.
2. **Make liveness more patient than readiness.** A common pattern is the same cheap endpoint with a higher `failureThreshold` for liveness, so the Pod is seen as not ready for a while before it is hard killed.
3. **Keep endpoints cheap and small.** They run every few seconds on every replica. A response bigger than 10KiB is cut off by the kubelet and shows up as broken-pipe errors in your logs.
4. **Do not rely on a liveness probe as an alerting system.** Restarting hides a bug; the restart count in `kubectl get pods` is the signal to watch.
5. **You do not need a readiness probe for draining on delete.** When a Pod is deleted its endpoint is marked not ready anyway (next module).

## Slow starters

Say an app needs up to 3 minutes to load data. With default liveness (`initialDelaySeconds: 0`, `periodSeconds: 10`, `failureThreshold: 3`) it is killed after about 30 seconds, forever. There are two fixes.

| Fix | Cost |
|---|---|
| raise `initialDelaySeconds` on liveness to 180 | every restart waits 180s even when the app starts in 5s, and a deadlock in that window is not noticed |
| add a **startup probe** with room for the slow case, keep liveness tight | none: the start-up budget is separate from the steady-state check |

The rule of the docs: if the container usually needs more than `initialDelaySeconds + failureThreshold x periodSeconds` to start, add a startup probe on the same endpoint as liveness and give it a high `failureThreshold`, leaving the liveness values alone.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: shop-api
  template:
    metadata:
      labels:
        app: shop-api
    spec:
      containers:
        - name: api
          image: registry.k8s.io/e2e-test-images/agnhost:2.66.1
          args: ["netexec", "--http-port=8080"]
          ports:
            - containerPort: 8080
          startupProbe:
            httpGet:
              path: /healthz
              port: 8080
            periodSeconds: 5
            failureThreshold: 36
          livenessProbe:
            httpGet:
              path: /healthz
              port: 8080
            periodSeconds: 10
            failureThreshold: 3
          readinessProbe:
            httpGet:
              path: /healthz
              port: 8080
            periodSeconds: 5
            failureThreshold: 2
```

The startup probe here allows 36 x 5s = 180 seconds. After the first success, the 30-second liveness check takes over.

If you must tell "still loading" from "broken", readiness is the better tool: the app is not ready, but it is not killed either. A startup probe is a hard limit, and when it runs out the container is restarted.

## Common mistakes

| Mistake | What happens | Fix |
|---|---|---|
| liveness calls the database or another service | a dependency outage restarts every Pod | check only the process; put dependency checks in readiness, or nowhere |
| same endpoint, same numbers for liveness and readiness | a slow moment both removes the Pod and restarts it | liveness: higher `failureThreshold`, readiness: quick to react |
| no readiness probe on a Deployment | a Pod gets traffic as soon as the process starts; a rolling update replaces every Pod before the new ones can serve | add a readiness probe (the Deployments section shows how updates wait for it) |
| `timeoutSeconds: 1` on a slow endpoint | under load, probes time out, Pods flap | measure the endpoint, set the timeout above its slow case |
| huge `periodSeconds` with `failureThreshold: 1` | one slow reply restarts the Pod, but real failures are noticed late | smaller period, a threshold of 3 |
| `exec` probe every second on a dense node | CPU spent forking processes | use `httpGet`, `tcpSocket` or `grpc`, or a longer period |
| probe on the wrong port or path | the Pod never becomes ready, or crash loops | probe the port the process really listens on; a config error counts as a failure |
| a very long `terminationGracePeriodSeconds` on the Pod, nothing on the probe | liveness restarts take as long as normal shutdowns | set a short probe-level value on the liveness probe |
| readiness probe that leaves zombie processes (`exec`) | the container accumulates processes | reap child processes, or use a non-exec probe |

> **Note:** changing a probe means a new Pod template, so a Deployment rolls out new Pods. Probes are not hot-reloaded in a running Pod.

## Decision table

| You want to... | Use |
|---|---|
| keep traffic away until the app has warmed up | readiness probe |
| take a Pod out of rotation while it is busy or draining, without a restart | readiness probe that fails on purpose |
| restart a process that is deadlocked | liveness probe with a tolerant threshold |
| allow a very slow start without slowing detection later | startup probe |
| restart when the process dies | nothing: restart policy already does it |
| tie readiness to an outside system such as a cloud load balancer | readiness gate (Conditions module) |

> **Key idea:** liveness checks only whether the process is stuck, readiness checks whether this Pod can serve right now, and a startup probe gives slow starters a separate, generous budget; a probe that checks dependencies turns one failure into a fleet-wide restart.
