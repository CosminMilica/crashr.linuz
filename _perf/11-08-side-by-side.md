---
title: "Side by side"
order: 8
level: cloud
summary: "Functions, SaaS and unikernels, then VMs, containers and microVMs compared on speed, memory, limits and who can observe what."
topics: ["FaaS", "unikernels", "comparison"]
takeaways:
  - "The less of the stack you run (FaaS, SaaS, unikernels), the less of it you can observe."
  - "Containers run at native speed with flexible sharing and operator visibility, but have the weakest isolation: one shared kernel."
  - "VMs and microVMs cost some memory and I/O but give each tenant its own kernel, strong isolation and full tracing tools."
  - "Do not choose by microbenchmark alone: the ability to see what the system is doing matters more than a few percent."
  - "A cloud tenant sees most with VMs or microVMs; a container platform operator sees most with containers."
---

## Less to manage, less to see

Beyond instances there are offerings where you never get a server:

| Type | What you hand over | Performance analysis |
|---|---|---|
| **FaaS** (functions as a service, "serverless") | a function; the platform runs it on demand | no host to log in to: you have your own timestamps and logs, plus the platform's metrics. **Cold starts** (starting a new function instance) can dominate latency |
| **SaaS** (software as a service) | everything: you just use the software | only the operator can analyze it; you can time requests from the client |
| **unikernels** | an app compiled together with just the kernel parts it needs, booted directly by a hypervisor | smaller code and attack surface, but no OS to run tools in and no `/proc`. Most can also run as a normal process for debugging; otherwise you need hypervisor-side profiling |

The rule of thumb: the less of the stack you run, the less of it you can observe.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 270" role="img" aria-label="A grid of what the tenant can observe. With a VM or microVM: the kernel with perf and BPF, processes, application metrics and client timing. With a container: not the kernel, but processes, application metrics and client timing. With functions as a service: only application logs and timing and client timing. With software as a service: only client timing.">
    <text class="edge-label" x="230" y="16">kernel</text>
    <text class="edge-label" x="380" y="16">processes</text>
    <text class="edge-label" x="530" y="16">application</text>
    <text class="edge-label" x="680" y="16">client</text>
    <rect class="band" x="0" y="26" width="760" height="56" rx="10" />
    <rect class="band" x="0" y="88" width="760" height="56" rx="10" />
    <rect class="band" x="0" y="150" width="760" height="56" rx="10" />
    <rect class="band" x="0" y="212" width="760" height="56" rx="10" />
    <text class="band-label" x="14" y="54">VM, microVM</text>
    <text class="band-label" x="14" y="116">container</text>
    <text class="band-label" x="14" y="178">FaaS</text>
    <text class="band-label" x="14" y="240">SaaS</text>
    <g class="node node--ok"><rect x="160" y="35" width="140" height="38" rx="8" /><text x="230" y="54">perf, BPF</text></g>
    <g class="node node--ok"><rect x="310" y="35" width="140" height="38" rx="8" /><text x="380" y="54">top, ps</text></g>
    <g class="node node--ok"><rect x="460" y="35" width="140" height="38" rx="8" /><text x="530" y="54">metrics</text></g>
    <g class="node node--ok"><rect x="610" y="35" width="140" height="38" rx="8" /><text x="680" y="54">timing</text></g>
    <g class="node node--muted"><rect x="160" y="97" width="140" height="38" rx="8" /><text x="230" y="116">host only</text></g>
    <g class="node node--ok"><rect x="310" y="97" width="140" height="38" rx="8" /><text x="380" y="116">top, ps</text></g>
    <g class="node node--ok"><rect x="460" y="97" width="140" height="38" rx="8" /><text x="530" y="116">metrics</text></g>
    <g class="node node--ok"><rect x="610" y="97" width="140" height="38" rx="8" /><text x="680" y="116">timing</text></g>
    <g class="node node--muted"><rect x="160" y="159" width="140" height="38" rx="8" /><text x="230" y="178">no</text></g>
    <g class="node node--muted"><rect x="310" y="159" width="140" height="38" rx="8" /><text x="380" y="178">no</text></g>
    <g class="node node--ok"><rect x="460" y="159" width="140" height="38" rx="8" /><text x="530" y="178">logs</text></g>
    <g class="node node--ok"><rect x="610" y="159" width="140" height="38" rx="8" /><text x="680" y="178">timing</text></g>
    <g class="node node--muted"><rect x="160" y="221" width="140" height="38" rx="8" /><text x="230" y="240">no</text></g>
    <g class="node node--muted"><rect x="310" y="221" width="140" height="38" rx="8" /><text x="380" y="240">no</text></g>
    <g class="node node--muted"><rect x="460" y="221" width="140" height="38" rx="8" /><text x="530" y="240">no</text></g>
    <g class="node node--ok"><rect x="610" y="221" width="140" height="38" rx="8" /><text x="680" y="240">timing</text></g>
  </svg>
  <figcaption>What you, the tenant, can look at for each kind of offering</figcaption>
</figure>

## VMs, containers and microVMs

| | Hardware VM | Container | MicroVM |
|---|---|---|---|
| example | KVM, Nitro | Docker, containerd | Firecracker, Kata |
| start time | seconds to a minute | milliseconds | about 100 ms |
| CPU speed | near native (hardware assist) | native | near native (hardware assist) |
| CPU allocation | fixed vCPUs | flexible: weights, quotas, cpusets; can burst | fixed vCPUs |
| memory access | some cost: two-step translation on TLB misses | none | same as VM |
| memory lost to overhead | guest kernel, VMM, page tables | none | guest kernel, a few MiB of VMM |
| memory allocation | fixed; possible double caching | flexible: unused memory serves as page cache for others | fixed; possible double caching |
| I/O throughput and latency | high throughput, low latency with SR-IOV or Nitro; worse through an emulating VMM | no built-in overhead; overlayfs and container networking add a little | through the VMM's virtio emulation (no passthrough in Firecracker) |
| resource controls | the most: hypervisor plus host kernel | many: whatever cgroups support | the most: VMM rate limiters plus host kernel |
| observability from the host | medium: per-VM usage and exits, not guest internals | high: everything | medium: like a VM |
| observability from the guest | high: own kernel, all tracing tools | medium: own processes, but host-wide counters and usually no kernel tracing | high: like a VM |
| observability favors | the tenant | the host operator | the tenant |
| different guest kernels | yes | no | yes |
| isolation | strong | weakest: one shared kernel | strong |

> **Note:** this table will age, but the questions behind each row won't: how is the CPU shared, where does memory go, how many steps does an I/O take, and who can see what.

## Don't compare by benchmark alone

Virtualization types are usually compared with microbenchmarks. Those miss the most valuable property: **being able to see what the system is doing**. Finding and removing unnecessary work often wins far more than the few percent between hypervisors.

| You are | Best visibility |
|---|---|
| the operator of a container platform | containers: every tenant process is visible from the host |
| a tenant on a public cloud | VMs or microVMs: your own kernel, so every tool in this course works |
| both, running your own containers on your own hosts | containers with kernel-level tooling on the host: full visibility, as long as you don't need isolation between tenants |

MicroVMs give tenants VM-grade visibility with container-like start times, which is a big reason they are spreading.

> **Key idea:** containers are fastest and most flexible and let the operator see everything; VMs and microVMs cost a little memory and I/O but give each tenant a kernel to analyze and stronger isolation. With FaaS and SaaS you trade both control and visibility for not running servers at all.
