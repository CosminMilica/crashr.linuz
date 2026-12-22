---
title: "Runtime classes"
order: 6
level: containers
summary: "Choosing how a Pod's containers are run: the RuntimeClass object, handlers, node selection with scheduling and the overhead of a sandbox."
topics: ["RuntimeClass", "handler", "scheduling", "overhead"]
takeaways:
  - "A RuntimeClass is a cluster-wide name mapped to a `handler` in the node CRI runtime; Pods pick it with `runtimeClassName`."
  - "Setup has two steps: configure the handler on the nodes, then create a RuntimeClass whose `handler` matches."
  - "A missing class or a node without the handler sends the Pod to `Failed`; the reason is in its events."
  - "`scheduling.nodeSelector` must match along with the Pod own selector, while its tolerations are merged in."
  - "`overhead.podFixed` makes the scheduler count the sandbox cost on top of the Pod requests."
---

## One cluster, several ways to run a container

Most Pods use the node's default runtime configuration. Sometimes one workload needs something different:

- a stronger sandbox (a virtual machine or a user-space kernel) for code you do not trust, at the cost of speed and memory;
- the same runtime with different settings, for example a special device or a tuned option.

A **RuntimeClass** is a named choice of runtime configuration. The class is a cluster-wide object (it has no namespace). A Pod picks one by name in `spec.runtimeClassName`. How such sandboxes isolate containers is explained in [gVisor, Kata, Firecracker]({{ site.baseurl }}{% link _ctr/05-04-sandbox-runtimes.md %}); this module is about the Kubernetes side.

## Setup has two steps

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 100" role="img" aria-label="How a Pod's runtimeClassName leads to a runtime configuration. The Pod names a RuntimeClass. The RuntimeClass holds a handler name, here runsc. The kubelet tells the container runtime to use that handler. The runtime's own configuration file must define a handler with the same name.">
    <defs><marker id="rc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="10" width="158" height="60" rx="8" /><text x="80" y="30">Pod</text><text x="80" y="52">runtimeClassName</text></g>
    <g class="node node--proc"><rect x="196" y="10" width="158" height="60" rx="8" /><text x="275" y="30">RuntimeClass</text><text x="275" y="52">handler: runsc</text></g>
    <g class="node node--call"><rect x="391" y="10" width="158" height="60" rx="8" /><text x="470" y="30">kubelet</text><text x="470" y="52">asks the CRI</text></g>
    <g class="node node--ok"><rect x="586" y="10" width="153" height="60" rx="8" /><text x="662" y="30">node runtime</text><text x="662" y="52">handler runsc</text></g>
    <path class="edge" d="M159 40H196" marker-end="url(#rc-head)" />
    <path class="edge" d="M354 40H391" marker-end="url(#rc-head)" />
    <path class="edge" d="M549 40H586" marker-end="url(#rc-head)" />
  </svg>
  <figcaption>The RuntimeClass is only a name that points at a handler; the handler itself lives in the node's runtime configuration</figcaption>
</figure>

1. **Configure the CRI runtime on the nodes.** Each variant gets a **handler** name, which must be a valid DNS label. How you write it depends on the runtime. In containerd it is a section under the runtimes table of `/etc/containerd/config.toml`; in CRI-O it is a table under `crio.runtime.runtimes` in `/etc/crio/crio.conf`. The runtime and its configuration are the administrator's work.
2. **Create a RuntimeClass** whose `handler` has that name.

```yaml
apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata:
  name: gvisor
handler: runsc
```

Then use it:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: untrusted-job
spec:
  runtimeClassName: gvisor
  containers:
    - name: job
      image: busybox:1.37
      command: ["sleep", "3600"]
```

With no `runtimeClassName`, the node's default handler is used, as if the feature did not exist.

> **Note:** If the named RuntimeClass does not exist, or the node cannot run its handler, the Pod goes to the terminal `Failed` phase. The reason is in the Pod's events. Because only administrators should decide what runs outside the default sandbox, limit who may create, update or delete RuntimeClass objects (this is usually the default).

By default Kubernetes assumes all nodes are set up the same way. If only some nodes have a handler, add `scheduling`.

Image pulls can also depend on the class: with the alpha feature gate `RuntimeClassInImageCriApi` (alpha since v1.29, off by default) the kubelet identifies an image by name plus runtime handler, which helps VM-based runtimes such as Windows Hyper-V containers.

## scheduling: land on the right nodes

`scheduling` (beta since v1.16) tells the cluster which nodes can run the class.

```yaml
apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata:
  name: gvisor
handler: runsc
overhead:
  podFixed:
    cpu: 250m
    memory: 120Mi
scheduling:
  nodeSelector:
    sandbox: gvisor
  tolerations:
    - key: sandbox
      operator: Equal
      value: gvisor
      effect: NoSchedule
```

| Field | What happens at admission |
|---|---|
| `scheduling.nodeSelector` | merged with the Pod's own `nodeSelector`: the Pod must match **both**. A conflict (the same key with different values) rejects the Pod |
| `scheduling.tolerations` | merged with the Pod's tolerations: the Pod tolerates **either**. Use it when sandbox nodes are tainted so that ordinary Pods stay away |

The label and the taint have to be put on the nodes by you. Node selectors and taints are explained in the Scheduling section.

## overhead: the cost of the sandbox

A sandbox is not free: a VM-based runtime needs memory and CPU for its own processes (stable). Those costs belong to the Pod but not to any container, so the scheduler would otherwise miss them. `overhead.podFixed` declares them, as resource quantities, for every Pod of the class. The scheduler then counts them on top of the Pod's requests when it picks a node. Resource accounting is covered in the Requests, limits & quotas section.

## Quick reference

| Field | Where | Meaning |
|---|---|---|
| `handler` | RuntimeClass | name of the configuration in the node's CRI runtime (required) |
| `overhead.podFixed` | RuntimeClass | extra CPU and memory a Pod of this class costs |
| `scheduling.nodeSelector` | RuntimeClass | labels a node must carry |
| `scheduling.tolerations` | RuntimeClass | taints those nodes may carry |
| `runtimeClassName` | Pod spec | which class to use; empty means the default handler |

> **Key idea:** A RuntimeClass is a name that maps to a handler in the node's runtime configuration. Pods choose it with `runtimeClassName`; use `scheduling` to keep them on nodes that have the handler, and `overhead` to pay for the sandbox.
