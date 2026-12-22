---
title: "Cloud basics"
order: 1
level: cloud
summary: "Instance types, scaling out instead of up, auto scaling, cloud storage, noisy neighbors and Kubernetes."
topics: ["instance types", "auto scaling", "multitenancy", "Kubernetes"]
takeaways:
  - "An instance type is a tunable: switch family or size with a redeploy and measure; `t` types are burstable, capped by credits."
  - "A vCPU on x86 is one hardware thread, so 2 vCPUs share a core; on Graviton each vCPU is a whole core."
  - "The cloud scales out with many small instances; a one-primary database needs shards or a distributed database."
  - "Auto scaling can pay for the wrong reason, so watch per-request cost, since a DoS or slower code also looks like demand."
  - "A noisy neighbor shares your CPU caches, memory bandwidth, disks and network; defend with resource controls and observability."
---

## The words

In the cloud you rent **instances**: virtual servers you create and destroy through an API, in seconds or minutes.

| Term | Meaning |
|---|---|
| **host** | the physical machine |
| **guest**, **tenant** | an instance running on that host; usually many share one host |
| **multitenancy** | several tenants on the same hardware |
| **hardware instance** | a virtual machine with its own kernel (infrastructure as a service, IaaS) |
| **OS instance** | a lighter instance built with OS virtualization: a container |
| **hypervisor** (VMM) | the software that creates and runs virtual machines |
| **public / private / hybrid cloud** | run by a provider / by your company / both |

This section covers the three ways instances are built: hardware VMs, containers, and lightweight VMs. The basics of each are in the Linux course: [Hypervisors]({{ site.baseurl }}{% link _modules/17-01-hypervisors.md %}) and [Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}).

## Instance types

Providers sell **instance types**: fixed mixes of CPUs, memory, storage and network. On AWS a type name reads like this:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>m</code><small>family</small></span>
    <span class="part part--2"><code>7</code><small>generation</small></span>
    <span class="part part--3"><code>g</code><small>options</small></span>
    <span class="part part--plain"><code>.</code><small>&nbsp;</small></span>
    <span class="part part--4"><code>2xlarge</code><small>size</small></span>
  </div>
  <figcaption>m7g.2xlarge: general purpose, 7th generation, Graviton (Arm) CPUs, 8 vCPUs and 32 GiB</figcaption>
</figure>

| Family | Optimized for |
|---|---|
| `m` | general purpose, balanced |
| `c` | compute: more CPU per GiB |
| `r`, `x` | memory |
| `i`, `d` | storage: fast local NVMe or many disks |
| `p`, `g` | GPUs and other accelerators |
| `t` | burstable: cheap, but CPU is capped by a credit balance |

Option letters say which CPU or extras you get: `g` Arm (Graviton), `a` AMD, `i` Intel, `d` local NVMe disks, `n` faster network. Within a family, each size step doubles the resources and roughly doubles the price, so price per unit of performance stays about the same. Some providers (Google Cloud, for example) also let you pick custom amounts.

> **Note:** a vCPU is not always a core. On x86 instances a vCPU is one hardware thread, so 2 vCPUs share one physical core. On Graviton, each vCPU is a whole core.

Since you can switch types with a redeploy, treat the instance type as one more **tunable**: try a different family or size and measure.

## Scale out, not up

A data center often scaled **vertically**: a bigger machine. That hits limits in price, CPU cache coherency, power and cooling. The cloud scales **horizontally**: more, smaller instances in parallel.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 240" role="img" aria-label="A load balancer spreads requests over three identical app instances. All three talk to a database that is split into shards. More instances can be added to the app tier as load grows.">
    <defs><marker id="cloud-basics-scale-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 105L268 45" marker-end="url(#cloud-basics-scale-head)" />
    <path class="edge" d="M170 110H268" marker-end="url(#cloud-basics-scale-head)" />
    <path class="edge" d="M170 115L268 175" marker-end="url(#cloud-basics-scale-head)" />
    <path class="edge" d="M450 45L538 85" marker-end="url(#cloud-basics-scale-head)" />
    <path class="edge" d="M450 110H538" marker-end="url(#cloud-basics-scale-head)" />
    <path class="edge" d="M450 175L538 135" marker-end="url(#cloud-basics-scale-head)" />
    <g class="node node--muted"><rect x="10" y="90" width="160" height="40" rx="8" /><text x="90" y="110">load balancer</text></g>
    <g class="node node--proc"><rect x="270" y="25" width="180" height="40" rx="8" /><text x="360" y="45">app instance</text></g>
    <g class="node node--proc"><rect x="270" y="90" width="180" height="40" rx="8" /><text x="360" y="110">app instance</text></g>
    <g class="node node--proc"><rect x="270" y="155" width="180" height="40" rx="8" /><text x="360" y="175">app instance</text></g>
    <g class="node node--call"><rect x="540" y="60" width="170" height="100" rx="8" /><text x="625" y="95">database</text><text x="625" y="125">shards</text></g>
    <text class="edge-label" x="360" y="226">auto scaling adds or removes instances here</text>
  </svg>
  <figcaption>Stateless tiers scale by adding instances; the database is the hard part</figcaption>
</figure>

Stateless tiers (web, app) scale easily. A classic database with one primary does not: you split its data into **shards**, each with its own database, or use a distributed, cloud-native database built to spread load over many nodes.

## Capacity planning

| | Data center | Cloud |
|---|---|---|
| getting a server | weeks or months | seconds to minutes |
| sizing mistake | lasts for years | fix it next hour |
| main activity | long-term forecasts before buying | **dynamic sizing** and short **scalability tests** on rented capacity |

**Auto scaling** (an AWS Auto Scaling group, a Kubernetes Horizontal Pod Autoscaler) adds and removes instances based on a metric such as CPU utilization or request rate. Because billing is per second or per minute, matching instance count to the daily load curve saves money at once, and so does any performance fix that lets fewer instances do the same work.

The risk is paying to scale for the wrong reason:

- a denial-of-service attack looks like real demand;
- a code change that makes each request slower also "needs" more instances.

Watch the per-request cost (CPU per request, instances per thousand requests), not only the instance count.

**Bursting** is the opposite trick: some platforms let an instance or container use idle CPU above its share for free. It buys time to see whether a load rise is real before you add capacity, but it also hides how much capacity you really have (see [Container limits]({{ site.baseurl }}{% link _perf/11-05-container-limits.md %})).

## Storage

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 210" role="img" aria-label="An instance has local instance storage, which is lost when the instance ends. Over the network it can also use block storage such as EBS, file storage such as EFS or NFS, and object storage such as S3. The network and storage are shared with other tenants.">
    <defs><marker id="cloud-basics-storage-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 95L408 30" marker-end="url(#cloud-basics-storage-head)" />
    <path class="edge" d="M190 102L408 85" marker-end="url(#cloud-basics-storage-head)" />
    <path class="edge" d="M190 108L408 135" marker-end="url(#cloud-basics-storage-head)" />
    <path class="edge" d="M190 115L408 185" marker-end="url(#cloud-basics-storage-head)" />
    <text class="edge-label" x="300" y="48">local</text>
    <text class="edge-label" x="260" y="200">network, shared</text>
    <g class="node node--proc"><rect x="10" y="85" width="180" height="40" rx="8" /><text x="100" y="105">instance</text></g>
    <g class="node node--muted"><rect x="410" y="10" width="300" height="40" rx="8" /><text x="560" y="30">instance store: ephemeral</text></g>
    <g class="node node--call"><rect x="410" y="65" width="300" height="40" rx="8" /><text x="560" y="85">block: EBS, iSCSI</text></g>
    <g class="node node--call"><rect x="410" y="115" width="300" height="40" rx="8" /><text x="560" y="135">file: EFS, NFS</text></g>
    <g class="node node--call"><rect x="410" y="165" width="300" height="40" rx="8" /><text x="560" y="185">object: S3, HTTP</text></g>
  </svg>
  <figcaption>Local storage is fast but temporary; persistent storage goes over a shared network</figcaption>
</figure>

| Kind | Persistence | Performance |
|---|---|---|
| instance store (local disk) | lost when the instance is stopped or destroyed | fast, predictable |
| network block, file, object | survives the instance | higher latency, and less predictable: the network and storage are shared with other tenants |

Two ways to make network storage behave: cache hot data in memory, and buy a guaranteed rate where offered (provisioned IOPS and throughput on a block volume).

## Noisy neighbors

Linux was always multi-user, but the cloud puts whole operating systems from different customers on one host. Tenants can't see each other (that would leak information), yet they share CPUs, caches, memory bandwidth, disks and network.

A **noisy neighbor** is a tenant whose load hurts yours: a backup during your peak, or someone benchmarking the platform to find its limits. Two defenses:

| Defense | What it does |
|---|---|
| **resource controls** | per-tenant limits and priorities for CPU, memory, disk and network, giving **performance isolation** |
| **observability** | lets operators see contention, tune limits and move tenants between hosts |

How much you can see depends on the kind of virtualization: that is the thread through the rest of this section.

## Kubernetes

**Kubernetes** (k8s) runs containers across a cluster of machines and is offered as a managed service by every large provider (EKS, GKE, AKS). The parts and the tooling are in [Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}); here is what matters for performance:

| Concept | Performance angle |
|---|---|
| **Pod** | containers that share a network namespace, so they talk over `localhost` |
| **Node** | a machine (often itself a cloud VM) running Pods |
| **Service** | a stable address in front of a changing set of Pods; implemented by `kube-proxy` rules or an eBPF replacement |
| **requests and limits** | CPU and memory a container asks for and may use; the scheduler places Pods by requests, the kernel enforces limits with cgroups |
| **Horizontal Pod Autoscaler** | adds Pod replicas based on utilization or another metric |

Two performance challenges stand out:

- **scheduling**: which Pods share a node decides who your noisy neighbors are. Kubernetes still has no built-in disk I/O limit, so disk contention between Pods is common.
- **networking**: container networking adds hops. It comes from a CNI plugin, such as Calico (iptables, nftables or eBPF data plane) or Cilium (eBPF, and can replace `kube-proxy`). The choice affects latency and CPU cost per packet.

> **Note:** the book (2020) describes Kubernetes running Docker containers. Since Kubernetes 1.24 (2022) Docker Engine is no longer a runtime: nodes use `containerd` or CRI-O through the Container Runtime Interface. Images built with Docker still run, since they are standard OCI images.

> **Key idea:** in the cloud the instance type is a tunable, capacity follows load within minutes, and every performance win lowers the bill. The price is sharing hardware with tenants you can't see, so resource controls and observability decide how predictable you are.
