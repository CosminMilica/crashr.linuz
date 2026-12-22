---
title: "Probes"
order: 4
level: pod-lifecycle
summary: "Startup, liveness and readiness probes side by side: what each one decides, the four check mechanisms, the timing fields and the three possible results."
topics: ["livenessProbe", "readinessProbe", "startupProbe", "httpGet"]
takeaways:
  - "Startup asks if the app has started, liveness asks if it must be restarted, readiness asks if it should get traffic."
  - "Failed liveness or startup kills the container; failed readiness only removes the Pod from Service endpoints, with no restart."
  - "Each probe uses one mechanism: `httpGet` (200 to 399), `tcpSocket`, `grpc` or `exec` (exit 0)."
  - "A probe fails only after `failureThreshold` consecutive misses; the defaults (period 10s, threshold 3) detect in about 30 seconds."
  - "Liveness and readiness do not run until the startup probe succeeds."
---

## Three questions, three probes

The kubelet can ask a running container questions on a timer. Each question is a **probe**, and each of the three kinds exists to drive one decision.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 244" role="img" aria-label="How the three probes act over time. The container starts and the startup probe runs first. While it has not succeeded, liveness and readiness probes do not run. If the startup probe fails too many times the container is restarted. Once it succeeds, the liveness probe runs forever and restarts the container when it fails, and the readiness probe runs forever and removes the Pod from Service endpoints when it fails.">
    <defs><marker id="prb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M122 110H182" marker-end="url(#prb-head)" />
    <path class="edge" d="M342 98L402 52" marker-end="url(#prb-head)" />
    <path class="edge" d="M342 122L402 168" marker-end="url(#prb-head)" />
    <path class="edge" d="M562 40H582" marker-end="url(#prb-head)" />
    <path class="edge" d="M562 180H582" marker-end="url(#prb-head)" />
    <text class="edge-label" x="152" y="94">starts</text>
    <text class="edge-label" x="354" y="64">passed</text>
    <text class="edge-label" x="354" y="162">passed</text>
    <g class="node node--muted"><rect x="2" y="90" width="120" height="40" rx="8" /><text x="62" y="110">container</text></g>
    <g class="node node--call"><rect x="182" y="90" width="160" height="40" rx="8" /><text x="262" y="110">startupProbe</text></g>
    <g class="node node--proc"><rect x="402" y="20" width="160" height="40" rx="8" /><text x="482" y="40">livenessProbe</text></g>
    <g class="node node--proc"><rect x="402" y="160" width="160" height="40" rx="8" /><text x="482" y="180">readinessProbe</text></g>
    <g class="node node--muted"><rect x="584" y="20" width="158" height="40" rx="8" /><text x="663" y="40">restart</text></g>
    <g class="node node--muted"><rect x="584" y="160" width="158" height="40" rx="8" /><text x="663" y="180">no traffic</text></g>
    <text class="edge-label" x="482" y="10">fails: kill container</text>
    <text class="edge-label" x="482" y="226">fails: leave Service endpoints</text>
  </svg>
  <figcaption>Startup gates the other two; liveness acts on the container, readiness acts on traffic</figcaption>
</figure>

| | Startup | Liveness | Readiness |
|---|---|---|---|
| Question | has the app finished starting? | is it stuck for good? | can it take requests now? |
| Runs | only until it first succeeds | all life long | all life long |
| On failure | the container is killed and its restart policy applies | the container is killed and its restart policy applies | the Pod is marked not ready and removed from the endpoints of matching Services; **no restart** |
| Others wait for it | liveness and readiness do not run until it succeeds | no | no |
| If you set none | counts as success | counts as success | counts as success (ready as soon as the container runs) |

Details worth knowing:

- Liveness does **not** wait for readiness. To delay it, use `initialDelaySeconds` or, better, a startup probe.
- Before its first success, the readiness result counts as failure.
- Readiness is the only probe that can recover on its own: the container keeps running, the probe keeps running, and the Pod returns to the endpoints when it passes again.
- If your process exits by itself when it is in a bad state, you do not need a liveness probe: the restart policy already restarts it.

## The four mechanisms

A probe must use exactly one of these.

| Mechanism | What the kubelet does | Succeeds when |
|---|---|---|
| `httpGet` | sends an HTTP `GET` to the Pod IP, a port and a path | status code is 200 up to 399 |
| `tcpSocket` | opens a TCP connection to the Pod IP and a port | the port accepts the connection (an immediate close is still healthy) |
| `grpc` | calls the gRPC health-checking service on a port | the answer is `SERVING` |
| `exec` | runs a command inside the container | it exits with code 0 |

```yaml
# pick ONE of these under a probe
httpGet:
  path: /healthz
  port: 8080
# tcpSocket:
#   port: 5432
# grpc:
#   port: 9090
#   service: readiness
# exec:
#   command: ["cat", "/tmp/ready"]
```

Which to choose:

| Mechanism | Best for | Careful with |
|---|---|---|
| `httpGet` | web apps and APIs with a health endpoint | the kubelet follows redirects to the **same host** only; a redirect to another host counts as success and logs a `ProbeWarning` event; it reads at most 10KiB of the body, so keep health responses tiny |
| `tcpSocket` | databases and brokers with no HTTP | it proves the port is open, not that the app works; the kubelet connects from the node, so the host cannot be a Service name |
| `grpc` | gRPC services that implement the health protocol | the port must be a number, not a name; no custom hostname; the optional `service` field lets one endpoint answer differently for liveness and readiness |
| `exec` | checks that need a file or a local tool | every run forks processes in the container; on busy nodes with short intervals that adds CPU load |

A few additions: the `httpGet` probe sends `User-Agent: kube-probe/<kubelet version>` and `Accept: */*`, and `httpHeaders` can override or blank them, which is also the right way to send a virtual-host `Host` header. HTTP probes can use HTTP/2 cleartext with `protocol: HTTP2` (feature gate `H2CContainerProbe`, beta since v1.38 and on by default, and only with `scheme: HTTP`), and gRPC probes can use TLS with `mode: TLS` (feature gate `GRPCContainerProbeTLS`); in both cases the kubelet does not verify the server certificate.

## Timing fields

All probes share these fields.

| Field | Default | Meaning |
|---|---|---|
| `initialDelaySeconds` | 0 | wait this long after the container starts before the first probe (not counting time before a startup probe passes) |
| `periodSeconds` | 10 | how often to probe, minimum 1; while a container is not ready, readiness may run more often to get ready sooner |
| `timeoutSeconds` | 1 | the probe fails if there is no answer within this time |
| `failureThreshold` | 3 | this many failures **in a row** make the result a failure |
| `successThreshold` | 1 | consecutive successes needed to recover; must be 1 for liveness and startup |
| `terminationGracePeriodSeconds` | the Pod's value | how long the kubelet waits before force-stopping a container killed by this probe (not allowed on readiness) |

A probe is considered failed only after `failureThreshold` consecutive failures. That makes **time to detect** a failure roughly `failureThreshold x periodSeconds`, plus up to a `timeoutSeconds` for the last attempt, plus `initialDelaySeconds` at the very start. The defaults mean about 30 seconds.

The probe-level `terminationGracePeriodSeconds` replaces the Pod-level value only for that probe's kill. A liveness failure rarely needs a long cleanup, so a short value (say 5) makes the restart quicker, while the Pod keeps its longer period for normal deletes.

## Probe results

Each run ends in one of three results.

| Result | Meaning | Action |
|---|---|---|
| `Success` | the check passed | none |
| `Failure` | the check failed | liveness and startup: kill the container and apply the restart policy; readiness: mark not ready |
| `Unknown` | the check could not be run | none, the kubelet tries again |

## Putting it together

A web server with all three probes:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-web
  labels:
    app: shop-web
spec:
  containers:
    - name: web
      image: nginx:1.29
      ports:
        - containerPort: 80
      startupProbe:
        httpGet:
          path: /
          port: 80
        periodSeconds: 5
        failureThreshold: 24
      livenessProbe:
        httpGet:
          path: /
          port: 80
        periodSeconds: 10
        timeoutSeconds: 2
        failureThreshold: 3
      readinessProbe:
        httpGet:
          path: /
          port: 80
        periodSeconds: 5
        failureThreshold: 2
```

Reading it:

- The startup probe allows up to 24 x 5s = **2 minutes** to start. During that time liveness and readiness do not run.
- After that, a stuck container is restarted after 3 failed checks, about 30s.
- The Pod leaves the Service endpoints after 2 failed readiness checks, about 10s, and comes back as soon as one passes.

To look at what the kubelet is doing, use `kubectl describe pod shop-web` (probe settings and failure events) and `kubectl get pod shop-web -w` to watch `READY` change.

> **Key idea:** startup asks "has it started?", liveness asks "must it be restarted?" and readiness asks "should it get traffic?"; each uses one of httpGet, tcpSocket, grpc or exec, and a failure only counts after `failureThreshold` misses in a row.
