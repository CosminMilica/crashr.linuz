---
title: "Pod totals"
order: 3
level: resources
summary: "How Kubernetes adds up container numbers into one effective request and limit for a Pod, why init and sidecar containers change the sum, and Pod-level resources."
topics: ["effective request", "init containers", "sidecar", "spec.resources"]
takeaways:
  - "The scheduler and quota use the Pod effective request, not the plain sum of its containers."
  - "It is the larger of the init phase (one init container plus running sidecars) and the steady state (sidecars plus app containers)."
  - "A heavy init container reserves its resources for the whole Pod life, so keep init requests small or use a Job."
  - "Order matters: only sidecars listed before an init container run beside it."
  - "Pod-level `spec.resources` gives all containers one shared budget in place of the per-container sum."
---

## The Pod is what gets placed

You write requests and limits on containers, but a Pod lands on a node as a whole. Everything that works on the Pod level uses one number per resource, the **effective request** and **effective limit**:

- the scheduler looks for a node with room for the effective request, and the node keeps that amount reserved for the Pod's whole life, even when the init phase is long over;
- quota and LimitRange checks (the next modules) use the effective values;
- on Linux, the Pod's own cgroup is sized from them.

If every container just ran for the whole life of the Pod, the effective request would be the plain sum. It is not, because **init containers** run one at a time before the app starts, and **sidecar containers** (init containers with `restartPolicy: Always`) start early and then keep running next to the app. The Pod section covers both in depth; here we only need their effect on the sum.

## The calculation

For each resource, Kubernetes works out two numbers and takes the larger.

| Phase | What runs | Request of the phase |
|---|---|---|
| **During init** | one init container at a time, plus every sidecar already started before it | for each init container: its own request plus the requests of the sidecars listed **before** it; take the highest of these |
| **After init** | all sidecars and all app containers together | the sum of their requests |

The **effective request** is the larger of the two, plus the Pod's overhead if the runtime class defines one (the Scheduling section covers Pod overhead). The effective limit is computed the same way with limits. If any container leaves its limit out, the effective limit for that resource is unlimited.

Here is a worker Pod with a log-shipping sidecar and a migration step. The sidecar is listed first, so it is already running when the migration starts:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-worker
spec:
  initContainers:
    - name: log-shipper
      image: busybox:1.37
      command: ["sleep", "infinity"]
      restartPolicy: Always
      resources:
        requests:
          cpu: 50m
    - name: migrate
      image: busybox:1.37
      command: ["sleep", "5"]
      resources:
        requests:
          cpu: 500m
  containers:
    - name: web
      image: nginx:1.29
      resources:
        requests:
          cpu: 200m
```

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 214" role="img" aria-label="Effective CPU request of the shop-worker Pod. During init the log-shipper sidecar (50m) runs together with the migrate init container (500m), a total of 550m. After init the sidecar (50m) and the web container (200m) run together, a total of 250m. The Pod's effective request is the larger of the two phases, 550m.">
    <text class="edge-label" x="68" y="44">during init</text>
    <g class="node node--muted"><rect x="150" y="20" width="130" height="44" rx="8" /><text x="215" y="34">sidecar</text><text x="215" y="52">50m</text></g>
    <g class="node node--proc"><rect x="290" y="20" width="210" height="44" rx="8" /><text x="395" y="34">init: migrate</text><text x="395" y="52">500m</text></g>
    <g class="node node--call"><rect x="520" y="20" width="230" height="44" rx="8" /><text x="635" y="42">sum: 550m</text></g>
    <text class="edge-label" x="68" y="114">after init</text>
    <g class="node node--muted"><rect x="150" y="90" width="130" height="44" rx="8" /><text x="215" y="104">sidecar</text><text x="215" y="122">50m</text></g>
    <g class="node node--proc"><rect x="290" y="90" width="210" height="44" rx="8" /><text x="395" y="104">app: web</text><text x="395" y="122">200m</text></g>
    <g class="node node--call"><rect x="520" y="90" width="230" height="44" rx="8" /><text x="635" y="112">sum: 250m</text></g>
    <g class="node node--ok"><rect x="150" y="160" width="600" height="44" rx="8" /><text x="450" y="182">effective request = larger of the two = 550m</text></g>
  </svg>
  <figcaption>The two phases never run at full strength at the same time, so the Pod reserves the bigger one</figcaption>
</figure>

Order matters, because only sidecars **listed before** an init container run alongside it. Using the same containers and changing one thing at a time:

| Change | During init | After init | Effective request |
|---|---|---|---|
| as written above | 50m + 500m = 550m | 50m + 200m = 250m | **550m** |
| `migrate` listed before `log-shipper` | 500m (no sidecar running yet) | 250m | **500m** |
| `web` requests 800m | 550m | 50m + 800m = 850m | **850m** |

Two practical consequences:

- A heavy init container reserves its resources for the whole Pod life, although it only runs for a few seconds. If a migration needs a lot of memory, the Pod pays for it forever. Keep init requests as small as the step really needs, or move heavy one-off work into a Job.
- The effective request is also what quota counts, and the Pod's QoS class considers every init, sidecar and app container alike.

## Resources for the whole Pod

Sometimes containers in one Pod are busy at different times, and per-container numbers waste room: each one must be sized for its own peak. **Pod-level resources** let you give the Pod one shared budget instead. They are stable in v1.38 and live in `spec.resources`, for `cpu`, `memory` and `hugepages-<size>`:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-pair
spec:
  resources:
    requests:
      cpu: "1"
      memory: 512Mi
    limits:
      cpu: "1"
      memory: 512Mi
  containers:
    - name: web
      image: nginx:1.29
    - name: log-shipper
      image: busybox:1.37
      command: ["sleep", "infinity"]
```

Neither container has numbers of its own, so both share the Pod's one core and 512 MiB, and either may use most of it while the other is idle.

The rules:

| Rule | Meaning |
|---|---|
| Pod-level wins | for scheduling, QoS class and the Pod's cgroup, the Pod-level numbers replace the sum of the containers for the resources they name |
| Request floor | a Pod-level request must be at least the effective request of the containers, init and sidecar containers included |
| Limit ceiling | no single container may have a limit higher than the Pod-level limit; the container limits may still add up to more than it |
| Defaults | a Pod-level request you leave out becomes the sum of the container requests, or the Pod-level limit when no container asks for that resource |
| Mixing | for a resource you do not name at the Pod level, the usual per-container calculation still applies |

You can still add container-level numbers on top, for instance to protect one container from the other with its own request.

> **Note:** a quick check when a Pod reserves more than you expect: list the init containers and sidecars with their requests, run the two-phase calculation by hand, and look for an init container (or a sidecar listed before one) that is bigger than the app.

> **Key idea:** a Pod's effective request is the larger of "init phase" (an init container plus the sidecars already running) and "steady state" (all sidecars plus all app containers), plus any overhead; Pod-level `spec.resources` replaces that sum with one shared budget.
