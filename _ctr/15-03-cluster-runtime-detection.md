---
title: "Runtime detection"
order: 3
level: k8s-ops
summary: "The Kubernetes layer on top of eBPF detection: pod and namespace context in every alert, Falco's audit-log plugin, Tetragon policies, and how to combine API, node and metrics signals."
topics: ["Falco", "k8saudit", "Tetragon", "correlation"]
takeaways:
  - "In a cluster, alerts need workload context and an audit stream beside syscalls, and the agent is a DaemonSet because Pods churn."
  - "Falco with the `k8saudit` plugin covers both syscalls and API audit events with one rule engine."
  - "Tetragon uses `TracingPolicy` objects and can kill a process in the kernel, so observe first and test before enforcing."
  - "Prevention comes first: hardened Pods, sandboxes, egress control and signed images keep the alert list short."
  - "Use minimal immutable node OSes, recycle nodes on a schedule, and treat node access as an event."
---

## What Kubernetes adds

[Runtime detection with eBPF]({{ site.baseurl }}{% link _ctr/06-04-auditing-and-detection.md %}) already showed how Falco and Tetragon watch system calls. In a cluster three things change:

1. **Context.** A raw alert says "process `sh` in container `3f2a...`". A cluster-aware one says "namespace `shop`, Pod `cart-7d9...`, image `registry/cart:1.4`, node `n-12`". Without that, nobody can tell whether it is the payment service or a test.
2. **A second event stream.** Besides syscalls on each node there is the API audit log. One shows what code *does*, the other what people and controllers *ask the cluster to do*.
3. **Churn.** Pods are short-lived and move between nodes. Detection has to be a **DaemonSet** (one agent per node, including every new node), and an alert must name the workload, because the Pod may be gone when you read it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 190" role="img" aria-label="Three signal sources feed one triage pipeline. The API audit log shows who asked the cluster to do what. The node agent, Falco or Tetragon running as a DaemonSet, shows what code does, tagged with pod and namespace. Metrics from Prometheus show resource use such as unusual CPU. All three go to a SIEM or alert router, where an on-call person correlates them by pod, namespace and time.">
    <defs><marker id="rd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="5" width="300" height="44" rx="8" /><text x="151" y="27">API audit log: what was asked</text></g>
    <g class="node node--call"><rect x="1" y="72" width="300" height="44" rx="8" /><text x="151" y="94">node agent: what code does</text></g>
    <g class="node node--muted"><rect x="1" y="139" width="300" height="44" rx="8" /><text x="151" y="161">metrics: how much it uses</text></g>
    <g class="node node--ok"><rect x="431" y="72" width="328" height="44" rx="8" /><text x="595" y="94">SIEM / alert router</text></g>
    <path class="edge" d="M301 27L431 85" marker-end="url(#rd-head)" />
    <path class="edge" d="M301 94H431" marker-end="url(#rd-head)" />
    <path class="edge" d="M301 161L431 103" marker-end="url(#rd-head)" />
    <text class="edge-label" x="595" y="150">join on pod, namespace, time</text>
  </svg>
  <figcaption>No single stream is enough; the cluster, the node and the meter each see a different part of an intrusion</figcaption>
</figure>

## Falco in a cluster

Falco runs as a DaemonSet and enriches each event with Kubernetes metadata (fields such as `k8s.ns.name` and `k8s.pod.name` in rule output). Its default rules already include cluster-flavoured ones such as a terminal shell in a container and a Pod that contacts the API server. Two points are specific to Kubernetes:

- **Install with the official Helm chart and pin the version.** Run the agent on every node, tolerations included, so a tainted node pool is not a blind spot. Forward alerts with Falcosidekick to your chat or SIEM. Remember it runs privileged or with BPF capabilities, like any node agent: it is a high-value target, so restrict who can edit its rules and its namespace.
- **The `k8saudit` plugin** lets Falco read the **API audit log** too, so one rule engine covers both streams. You point the API server's audit webhook at Falco's listener (or have it read the log). Rules then use `ka.*` fields instead of syscall fields:

```yaml
- rule: Exec into a pod
  desc: Someone opened a shell or ran a command in a pod through the API
  condition: ka.verb in (create, get) and ka.target.resource = pods and ka.target.subresource = exec
  output: Exec (user=%ka.user.name ns=%ka.target.namespace pod=%ka.target.name uri=%ka.uri)
  priority: NOTICE
  source: k8s_audit
  tags: [k8s]
```

This is the Falco form of the alerts in the previous module. A managed cluster that does not expose its API server's webhook can still feed Falco from the provider's audit log stream; the plugin documentation lists the supported sources. Field names change between versions, so copy from the current rules repository, not from a blog.

## Tetragon

Tetragon (from the Cilium project) is the option when you want to **stop** behaviour, not only report it, and it is Kubernetes-native: policies are objects.

| Object | Scope |
|---|---|
| `TracingPolicy` | the whole cluster |
| `TracingPolicyNamespaced` | one namespace |

Policies attach eBPF hooks to kernel functions or syscalls, filter by namespace, Pod labels or binary, and either log the event or apply an action in the kernel, such as sending `SIGKILL` to the process or overriding the call's return value. Events carry the workload's identity. It runs alongside any CNI, not only Cilium.

Use the same discipline as in Part I: observe first, write the policy for one well-understood behaviour (for example, execution of `xmrig` or a shell in a hardened image), test in staging, then enforce. A policy that kills the wrong process in production is an outage you caused.

## Prevention still comes first

Detection is the second line. The first line is what you configure so the bad thing cannot happen, and each deserves its own section of this course:

| Layer | Where to read |
|---|---|
| Pod hardening: non-root, read-only root filesystem, dropped capabilities, seccomp `RuntimeDefault`, Pod Security Admission | the Pod security section; Part I: [Capabilities & root]({{ site.baseurl }}{% link _ctr/02-03-capabilities-and-root.md %}), [Seccomp]({{ site.baseurl }}{% link _ctr/02-04-seccomp.md %}) |
| A different kernel for risky workloads: gVisor, Kata via `RuntimeClass` | Part I: [Choosing isolation]({{ site.baseurl }}{% link _ctr/05-05-choosing-isolation.md %}) |
| Egress control, so a compromised Pod cannot call a mining pool or the metadata service | the Network section |
| Only signed, scanned images run | the Supply chain section |

An immutable, minimal Pod also makes detection quieter: if the image cannot spawn a shell or write to its filesystem, then any shell or write is a high-confidence alert.

## The nodes underneath

Everything above trusts the node. A few cluster-specific habits (the general case is in [Container hosts]({{ site.baseurl }}{% link _ctr/06-01-container-hosts.md %}) and [Updating]({{ site.baseurl }}{% link _ctr/06-02-updating.md %})):

- **Use a minimal, immutable node OS** that does one job: Bottlerocket, Flatcar, Talos or the provider's container-optimised image. No package manager, no SSH, a read-only root; Talos has no shell at all and is managed through an API. Fewer tools, fewer things to patch and to abuse.
- **Recycle nodes on a schedule.** Replace each node from the image every few days or weeks. Whatever an attacker planted on a node's disk or in its memory disappears, patches arrive without a special project, and you practise the replacement you will need in an emergency. It does not remove an attacker who has also got credentials or a persistence object in the API, so recycling complements audit and detection.
- **Treat node access as an event.** Make direct login rare and logged; for debugging, a Pod created with `kubectl debug node/NAME` gets the node's filesystem under `/host`, so it is both useful and an alert-worthy audit event.
- **Keep the kubelet closed**: no anonymous access, authorization on, the read-only port off (see the Cluster section).

> **Note:** do not let the security agent become the weak point. Pin its image by digest, give it only the capabilities it needs, and decide beforehand what happens to the cluster if the agent breaks (fail open for availability, or fail closed and block deploys). Write that decision down.

> **Key idea:** in a cluster, detect with three streams (API audit, node agent such as Falco or Tetragon with pod context, and metrics), correlate them by workload and time, and let hardening and immutable, regularly replaced nodes keep the alert list short.
