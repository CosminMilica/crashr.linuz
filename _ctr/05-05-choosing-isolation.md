---
title: "Choosing isolation"
order: 5
level: runtimes
summary: "What a sandbox costs and breaks, the new risks it adds, and how a Kubernetes RuntimeClass maps a Pod to a runtime handler on the node."
topics: ["RuntimeClass", "trade-offs", "runtime handler", "node pools"]
takeaways:
  - "Stronger isolation costs startup time, memory per Pod and packing density; measure with your own workload."
  - "In sandboxes `privileged`, `hostPath`, `hostPID` and host eBPF agents change or fail, so test the real app first."
  - "A sandbox adds its own bugs and does nothing for stolen tokens, wide RBAC or open egress."
  - "A RuntimeClass names a node runtime handler; add `overhead` and `scheduling` so Pods land on nodes that have it."
  - "RuntimeClass chooses but does not enforce; admission policy must make it mandatory."
---

## What you pay

Stronger isolation is never free. Measure it with your own workload before you commit.

| Cost | gVisor | Kata / Firecracker (VM) |
|---|---|---|
| Start time | small: no kernel to boot, but a Sentry to start | slower than runc: a guest kernel boots, tens to hundreds of milliseconds more |
| CPU | system calls pay extra, compute-bound code is close to native | near native, VM exits on I/O |
| Memory | modest | a guest kernel and its page cache per VM or Pod; budget it |
| I/O | file and network paths are longer | virtio adds a hop; no passthrough on Firecracker |
| Packing | like containers | fewer Pods per node |
| Hardware | none special | KVM: bare metal, or nested virtualisation |

## What breaks

A sandbox presents a "Linux-like" machine that is not the host. Things that assume the real host kernel can change or fail:

| Feature | In a sandbox |
|---|---|
| `privileged: true`, host devices | do not work as on runc, or are refused; that is partly the point |
| `hostPath`, `hostNetwork`, `hostPID` | limited or different; a VM cannot share the host's PID or network namespace |
| unusual system calls, `ioctl`s, `/proc` and `/sys` files | unsupported in gVisor; a guest kernel in a VM only has the modules it was built with |
| eBPF and node agents (security, tracing) | an agent on the host sees one VMM process, or the Sentry, not your app's calls; observability has to run in the Pod |
| GPUs and special hardware | possible with extra work in VMs, unsupported on Firecracker |
| debugging | `strace` and `perf` from the host show the sandbox, not the app |

So: test the real application, with its real traffic and sidecars, in the sandbox in a pre-production cluster.

## New risks

Sandboxing swaps one risk for another smaller one; it does not remove risk.

- **New code has new bugs.** Sentry, VMMs and their device models have had security fixes. Patch them like the runtime and kernel: they are on your node.
- **Weakened sandboxes.** A "privileged" sandbox, or one with host networking or passthrough devices, gives back much of the isolation. Do not add exceptions for convenience.
- **False comfort.** A sandbox does nothing for a stolen service-account token, an over-wide RBAC role or an open egress path. Those are still the main way in.
- **Obscurity.** Few attackers target sandboxes today. That is luck, not a defence.
- **Harder operations.** Debugging, logging and metrics take new habits. See [Observability]({{ site.baseurl }}{% link _perf/11-07-microvms.md %}) in the microVMs module for what the host can and cannot see.

## RuntimeClass: the Kubernetes hook

A node can have several runtimes. A **RuntimeClass** gives a runtime handler a name that a Pod can ask for. It has been stable (`node.k8s.io/v1`) since Kubernetes 1.20.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 184" role="img" aria-label="A Pod names a RuntimeClass. The RuntimeClass adds a node selector, tolerations and an overhead to the Pod. The scheduler places the Pod on a node that has the runtime. The kubelet there asks containerd over the CRI to use the runtime handler named in the RuntimeClass, and containerd starts the Pod with runsc or Kata instead of runc.">
    <defs><marker id="rc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H241" marker-end="url(#rc-head)" />
    <path class="edge" d="M411 40H531" marker-end="url(#rc-head)" />
    <path class="edge" d="M596 60V120" marker-end="url(#rc-head)" />
    <path class="edge" d="M531 140H491" marker-end="url(#rc-head)" />
    <path class="edge" d="M321 140H151" marker-end="url(#rc-head)" />
    <text class="edge-label" x="181" y="30">by name</text>
    <text class="edge-label" x="471" y="30">nodeSelector</text>
    <text class="edge-label" x="626" y="94">bind</text>
    <text class="edge-label" x="511" y="162">CRI</text>
    <text class="edge-label" x="236" y="162">handler</text>
    <g class="node node--proc"><rect x="1" y="20" width="120" height="40" rx="8" /><text x="61" y="40">Pod</text></g>
    <g class="node node--ok"><rect x="241" y="20" width="170" height="40" rx="8" /><text x="326" y="40">RuntimeClass</text></g>
    <g class="node node--proc"><rect x="531" y="20" width="130" height="40" rx="8" /><text x="596" y="40">scheduler</text></g>
    <g class="node node--proc"><rect x="531" y="120" width="130" height="40" rx="8" /><text x="596" y="140">kubelet</text></g>
    <g class="node node--proc"><rect x="321" y="120" width="170" height="40" rx="8" /><text x="406" y="140">containerd</text></g>
    <g class="node node--call"><rect x="1" y="120" width="150" height="40" rx="8" /><text x="76" y="140">runsc / kata</text></g>
  </svg>
  <figcaption>The Pod asks for a name; the node's runtime configuration decides what that name means</figcaption>
</figure>

**Step 1: configure the node.** The handler is defined in the engine, not in Kubernetes. For containerd 1.x with the default config format:

```
[plugins."io.containerd.grpc.v1.cri".containerd.runtimes.runsc]
  runtime_type = "io.containerd.runsc.v1"
```

For Kata the type is `io.containerd.kata.v2`. CRI-O uses a `[crio.runtime.runtimes.NAME]` table with a `runtime_path`. The table's name differs in containerd 2.x, so generate the current layout with `containerd config default` and edit that.

**Step 2: create the RuntimeClass.**

```
apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata:
  name: gvisor
handler: runsc            # must match the runtime name on the node
overhead:
  podFixed:
    cpu: 100m
    memory: 64Mi          # example: sandbox costs added to the Pod's requests
scheduling:
  nodeSelector:
    sandbox: gvisor       # label on nodes that have the runtime
  tolerations:
  - key: sandbox
    operator: Equal
    value: gvisor
    effect: NoSchedule
```

**Step 3: use it.**

```
spec:
  runtimeClassName: gvisor
```

Check with `kubectl get runtimeclass` and `kubectl get pod NAME -o jsonpath='{.spec.runtimeClassName}'`. If the handler does not exist on the node, the Pod stays in `ContainerCreating` with a sandbox error: that is why `scheduling` must keep it on nodes that have it.

> **Note:** RuntimeClass chooses; it does not enforce. A Pod without `runtimeClassName` runs with the default runtime (runc), and anyone who can create Pods can leave the field out. To require it for a namespace or for labelled workloads, use admission policy: see the Pod security section.

## A simple rollout

| Tier | Workload | Isolation |
|---|---|---|
| 1 | ordinary internal services | runc with seccomp `RuntimeDefault`, dropped capabilities, non-root, patched nodes |
| 2 | internet-facing parsers, CI jobs, plugin hosts | gVisor, on a tainted sandbox node pool |
| 3 | multi-tenant code execution, strongly sensitive data | VM-based (Kata) on bare metal or nested-virtualisation nodes, plus network and RBAC separation |

Pilot with one workload, compare latency and cost against runc, then widen. Keep sandboxed workloads on their own nodes so a runc neighbour cannot share a kernel with them.

> **Key idea:** pick the isolation per workload by risk and measured cost; RuntimeClass names the runtime on the node, and policy, not the Pod author, must make it mandatory.
