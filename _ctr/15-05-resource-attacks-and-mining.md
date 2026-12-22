---
title: "Resource attacks"
order: 5
level: k8s-ops
summary: "Quotas, LimitRange and PID limits against noisy and hostile workloads, the fork bomb, and why cryptomining is the most common real payload in a compromised cluster."
topics: ["ResourceQuota", "LimitRange", "pid limit", "cryptomining"]
takeaways:
  - "A ResourceQuota caps a namespace; once it covers CPU or memory, every Pod must declare requests and limits."
  - "A LimitRange fills in defaults and refuses Pods above `max`."
  - "A CPU limit only throttles and a memory limit means an OOM kill, so limits reduce damage but do not detect a miner."
  - "Set `podPidsLimit` in the kubelet config, or a fork bomb can exhaust the node's PID space."
  - "A miner shows as flat full CPU, odd DaemonSets and a rising bill; close the entry, block egress, and do not just delete the Pod."
---

## Why this is a security topic

A cluster shares CPU, memory, disk, process slots and a bill. A workload that takes more than its share is a denial of service for its neighbours, whether it is a bug, a hostile tenant or an intruder's payload. The container-level mechanism is in [Resource limits]({{ site.baseurl }}{% link _ctr/02-02-resource-limits.md %}) (cgroups, `memory.max`, `pids.max`). Kubernetes adds the policy on top: **who may ask for how much, and what happens when they do not say**.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Namespace</span><span class="stack-mode">ResourceQuota</span></div>
    <ul><li>total CPU and memory requests and limits</li><li>number of Pods, Services, volumes, Jobs</li><li>LoadBalancers</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Pod and container</span><span class="stack-mode">LimitRange, requests and limits</span></div>
    <ul><li>default values when none are given</li><li>minimum and maximum per container</li><li>cgroup memory, CPU, ephemeral storage</li></ul>
  </div>
  <div class="stack-layer">
    <div class="stack-head"><span class="stack-title">Node</span><span class="stack-mode">kubelet settings</span></div>
    <ul><li>PID limit per Pod</li><li>reserved CPU, memory and PIDs for the system</li><li>eviction thresholds</li></ul>
  </div>
  <figcaption>Three nested fences: the namespace total, the single Pod, the node itself</figcaption>
</figure>

## ResourceQuota: a budget per namespace

A **ResourceQuota** caps the total a namespace may use or create. When a request would exceed it, the API server rejects it.

```yaml
apiVersion: v1
kind: ResourceQuota
metadata:
  name: team-a
  namespace: team-a
spec:
  hard:
    requests.cpu: "20"
    requests.memory: 64Gi
    limits.cpu: "40"
    limits.memory: 128Gi
    pods: "100"
    persistentvolumeclaims: "20"
    services.loadbalancers: "2"
    count/jobs.batch: "50"
```

Gotchas:

- Once a quota covers CPU or memory, every Pod in that namespace **must** state requests and limits for them, or it is rejected. A LimitRange (below) fills in defaults so developers are not blocked.
- Quotas count *objects and declared amounts*, not live usage. A Pod that stays within its limit but burns its whole limit all day is still allowed.
- Count caps matter as much as CPU: `pods`, `count/jobs.batch` and `services.loadbalancers` limit how much an attacker with write access to one namespace can create (and how many cloud load balancers, which cost money, they can order).
- A quota protects the cluster from a namespace. It does nothing inside the namespace: one rogue Pod can still eat its team's budget.

## LimitRange: defaults and bounds

A **LimitRange** sets per-container defaults and minimum or maximum sizes in a namespace.

```yaml
apiVersion: v1
kind: LimitRange
metadata:
  name: defaults
  namespace: team-a
spec:
  limits:
  - type: Container
    defaultRequest:
      cpu: 100m
      memory: 128Mi
    default:
      cpu: 500m
      memory: 256Mi
    max:
      cpu: "4"
      memory: 8Gi
```

A Pod with no limits gets the defaults; a Pod asking for more than `max` is refused. This closes the gap where a manifest simply omits resources, which a static scanner (previous module) can also flag. Note the limits only apply at admission time: they do not change Pods that already exist.

> **Note:** a CPU limit **throttles**, it never kills, and a memory limit means an **OOM kill** when exceeded. That is why a mining process under a CPU limit still runs, only slower, and why many small miners add up. Limits reduce the damage, they do not detect it.

## Process limits and the fork bomb

A **fork bomb** is a process that keeps copying itself until the machine has no process slots or memory left. In a container the classic one-liner is `:(){ :|:& };:`. Without a limit it can exhaust the **node's** PID space and break every Pod there, including the kubelet and runtime.

The cgroup `pids.max` stops it ([Resource limits]({{ site.baseurl }}{% link _ctr/02-02-resource-limits.md %}) shows the file). In Kubernetes you set it **per node**, in the kubelet configuration, so it applies to every Pod:

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
podPidsLimit: 1024        # example value: tune per workload
systemReserved:
  pid: "1000"             # keep slots for the OS and kubelet
evictionHard:
  pid.available: "10%"
```

This feature was alpha when the book was written; it is stable now. The container runtime has its own default too, so check the effective value on a node instead of assuming. A limit that is too low breaks legitimate multi-process or thread-heavy programs (some Java and build tools), so pick it by measuring, not guessing.

## Cryptomining: the usual payload

When attackers get code running in a cluster, the most common thing they do is mine Monero. Reasons: it needs no data to steal and no buyer, it pays straight away, and a cluster has lots of CPU, paid for by someone else. Public cases include a high-profile 2018 compromise of an unprotected Kubernetes console, and many later campaigns by groups such as TeamTNT and Kinsing that scan the internet for exposed Docker and Kubernetes endpoints.

How they get in, and where this course covers the defence:

| Entry | Defence |
|---|---|
| API server or kubelet open to the internet, anonymous access on | Cluster and Authentication sections |
| An admin UI or tool exposed without auth | the Cluster section |
| A leaked kubeconfig or token (Git, CI logs, a laptop) | Authentication and Secrets sections |
| A remote-code-execution bug in an application, then the Pod's service account | Pod security and Authorization sections: least privilege, no token mounted |
| An allowed-to-deploy identity running a public miner image | Supply chain section: only signed images from your registry |
| A poisoned or typo-squatted image or dependency | Supply chain section and Part I [Image risks]({{ site.baseurl }}{% link _ctr/03-01-image-risks.md %}) |

### What a miner looks like

- **CPU:** a container using its whole limit at a flat, constant level, around the clock, often at night as well.
- **API:** new Deployments, DaemonSets or CronJobs in unexpected namespaces (`kube-system` and look-alike names are popular), with images you do not recognise, a name such as `xmrig` or a public image pulled from Docker Hub, or a DaemonSet that lands on every node.
- **Network:** connections to a mining pool (the Stratum protocol, often TCP ports in the 3333 to 5555 range, or pool domain names), or traffic through a proxy to hide the pool.
- **Bill and scaler:** the cluster autoscaler adds nodes because Pods ask for CPU, and the cloud bill rises. A cost alert is a surprisingly good detector.
- **Process:** a binary dropped in `/tmp` or a hidden path, run under a harmless name, with `curl | sh` shortly before.

An example Prometheus rule for the CPU symptom (adjust to your metric names and baselines):

```yaml
- alert: ContainerCpuSaturatedForHours
  expr: |
    sum by (namespace, pod, container) (rate(container_cpu_usage_seconds_total{container!=""}[5m]))
      / on (namespace, pod, container)
    sum by (namespace, pod, container) (kube_pod_container_resource_limits{resource="cpu"}) > 0.9
  for: 2h
  labels:
    severity: warning
```

It will also flag busy batch jobs, so scope it by namespace and workload class.

### Layers that catch it

1. **Prevent entry**: the sections named in the table.
2. **Limit what runs**: signed images only, no hostile images from public registries, a read-only root filesystem, no shell.
3. **Block egress** to the internet except to what each workload needs: a miner that cannot reach its pool earns nothing. See the Network section.
4. **Detect**: runtime rules for a Stratum connection or known miner binaries in Falco or Tetragon, audit alerts for new DaemonSets and CronJobs, and CPU and cost alerts.
5. **Contain**: quotas and CPU limits, so one namespace cannot use the whole cluster or order unlimited nodes. Cap the autoscaler's maximum size too.

When you find one, do not just delete the Pod: the Deployment, CronJob or DaemonSet that created it will make another, and the *entry* is still open. Follow [Incident response]({{ site.baseurl }}{% link _ctr/06-05-incident-response.md %}): preserve evidence, find the way in, rotate every credential the Pod could read, and check the rest of the cluster for a second foothold.

> **Key idea:** give every namespace a ResourceQuota and a LimitRange, set a PID limit on the nodes, and treat unexplained steady CPU, unfamiliar workloads and a rising bill as signs of a miner, whose real cure is closing the entry and blocking egress.
