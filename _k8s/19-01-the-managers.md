---
title: "Managers"
order: 1
level: node-resources
summary: "The four resource managers inside the kubelet, what each one hands out, how they agree on NUMA placement through the Topology Manager, and when you need any of this."
topics: ["kubelet", "Topology Manager", "CPU Manager", "Memory Manager"]
takeaways:
  - "Requests and limits do not say which CPUs or memory a container gets; four kubelet managers (CPU, Memory, Device, Topology) do."
  - "The Topology Manager hands out nothing itself; it makes the other three agree on one NUMA node."
  - "They are per-node kubelet settings with defaults of `none`, and the scheduler knows nothing about them."
  - "Most web apps, APIs and batch jobs need none of this; pinning trades utilisation for predictability."
---

## Beyond requests and limits

A request tells the scheduler how much room a container needs. A limit tells the kernel where to stop it. Neither says **which** CPUs or **which** memory the container gets. By default the kernel decides on its own and moves processes around as it sees fit, and the kubelet enforces CPU limits with a time quota (CFS quota, see the [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) lesson). For most web apps that is fine.

Some workloads care about where they run: a packet processor, a trading engine, a database that is tuned around its CPU caches, a job that talks to a GPU or a fast network card. They want the same CPUs every time, memory that sits close to those CPUs, and a device on the same side of the machine. The kubelet has four small components for this job. They are the **resource managers**.

| Manager | Hands out | Applies to | Stage in v1.38 |
|---|---|---|---|
| **CPU Manager** | exclusive CPUs | containers of `Guaranteed` Pods with a whole number of CPUs | stable |
| **Memory Manager** | memory (and huge pages) from chosen NUMA nodes | containers of `Guaranteed` Pods | stable since v1.32 |
| **Device Manager** | devices from device plugins | containers that ask for an extended resource | stable since v1.26 |
| **Topology Manager** | nothing itself: it makes the other three agree | every Pod, according to its policy | stable |

All of them are settings of the **kubelet**, so they are per node. You switch them on in the node's kubelet configuration file, and different node pools can use different settings. The scheduler knows nothing about them: it still places a Pod by requests alone, and the kubelet on that node may refuse it afterwards if the node cannot satisfy the placement rules.

> **Note:** QoS classes decide who qualifies. A Pod is `Guaranteed` only when every container sets requests equal to limits for CPU and memory. The QoS classes are explained in the Pod lifecycle section, and requests and limits in the Requests, limits & quotas section.

## What is NUMA

A big server has more than one CPU socket, and each socket has its own memory banks. Reading memory that belongs to the other socket is slower. Each socket with its memory (and the PCIe devices wired to it) is a **NUMA node**. [Kernel subsystems]({{ site.baseurl }}{% link _perf/03-03-kernel-subsystems.md %}) in the performance course shows how to see them with `lscpu`. The managers try to keep one container's CPUs, memory and devices on **one** NUMA node.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 200" role="img" aria-label="Three resource managers, the CPU Manager, the Memory Manager and the Device Manager, each send NUMA hints to the Topology Manager. The Topology Manager applies its policy and either admits the Pod or rejects it.">
    <defs><marker id="mgr-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0 L10 5 L0 10 z"/></marker></defs>
    <g class="node node--proc"><rect x="10" y="15" width="200" height="36" rx="6"/><text x="110" y="33">CPU Manager</text></g>
    <g class="node node--proc"><rect x="10" y="82" width="200" height="36" rx="6"/><text x="110" y="100">Memory Manager</text></g>
    <g class="node node--proc"><rect x="10" y="149" width="200" height="36" rx="6"/><text x="110" y="167">Device Manager</text></g>
    <g class="node node--call"><rect x="290" y="72" width="200" height="56" rx="6"/><text x="390" y="100">Topology Manager</text></g>
    <g class="node node--ok"><rect x="550" y="30" width="140" height="36" rx="6"/><text x="620" y="48">admit Pod</text></g>
    <g class="node node--muted"><rect x="550" y="134" width="140" height="36" rx="6"/><text x="620" y="152">reject Pod</text></g>
    <path class="edge" d="M210 33 L290 86" marker-end="url(#mgr-arrow)"/>
    <path class="edge" d="M210 100 L290 100" marker-end="url(#mgr-arrow)"/>
    <path class="edge" d="M210 167 L290 114" marker-end="url(#mgr-arrow)"/>
    <path class="edge" d="M490 88 L550 56" marker-end="url(#mgr-arrow)"/>
    <path class="edge" d="M490 112 L550 144" marker-end="url(#mgr-arrow)"/>
    <text class="edge-label" x="250" y="14">hints</text>
  </svg>
  <figcaption>At admission each manager says which NUMA nodes could serve the Pod; the Topology Manager merges the answers and applies its policy</figcaption>
</figure>

## Turning them on

Everything is set in the `KubeletConfiguration` file of the node. The CPU, Memory and Topology settings are separate switches:

| Field | Values | Default |
|---|---|---|
| `cpuManagerPolicy` | `none`, `static` | `none` |
| `memoryManagerPolicy` | `None`, `Static` | `None` |
| `topologyManagerPolicy` | `none`, `best-effort`, `restricted`, `single-numa-node` | `none` |
| `topologyManagerScope` | `container`, `pod` | `container` |

With the defaults, none of the managers does anything beyond what the kubelet always did. The next three lessons explain each policy.

## Do you need them

| Your workload | Use the managers? |
|---|---|
| Web apps, APIs, workers, batch jobs | No. Set sensible requests and limits and stop there |
| Latency-critical code that suffers when it is throttled or moved between cores | CPU Manager `static` |
| Code that is memory-bandwidth bound, or that must not cross sockets | plus Memory Manager and Topology Manager |
| GPUs, SR-IOV or other devices that should sit next to the CPUs | plus Topology Manager with device plugins |

Each exclusive CPU is a CPU that no other Pod can use, even when it is idle. Pinning trades utilisation for predictability, so pin only the Pods that need it.

> **Key idea:** The kubelet has four resource managers. The CPU, Memory and Device Managers hand out exclusive resources, the Topology Manager makes them agree on one NUMA node, and all of it is per-node kubelet configuration that most workloads never need.
