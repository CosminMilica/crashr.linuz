---
title: "In the cloud"
order: 9
level: introduction
summary: "What the cloud changes: capacity on demand, savings you see at once, noisy neighbors you can't see."
topics: ["instances", "noisy neighbor", "steal time"]
takeaways:
  - "In the cloud a performance win shows on the bill within the hour, so analysis is worth more."
  - "Capacity planning matters less because you can add instances in minutes."
  - "Noisy neighbors share your host and you cannot see them."
  - "Watch `st` (steal time) in `vmstat`, and disk latency that rises while your own I/O stays flat."
---

## Capacity on demand

In the cloud you rent computing as small virtual machines called **instances**, and add more within minutes. That changes performance work in two ways:

| | Data center | Cloud |
|---|---|---|
| Capacity planning | critical: buying hardware takes months | less critical: add instances when needed |
| Savings from a performance win | only when the contract or hardware cycle ends | at once: fewer instances, smaller bill next hour |

Because you pay by the minute or hour, making software use fewer resources turns straight into money. That is why the cloud made performance analysis *more* valuable, not less.

## Noisy neighbors

Your instance shares a physical host with other customers (**tenants**). Their load can slow you down, and you can't see it:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 250" role="img" aria-label="Your instance and a neighbor's instance run on the same hypervisor and share the same disks, network card and CPU caches. The neighbor's heavy I/O slows your I/O, but you only see your own side.">
    <defs><marker id="cloud-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 60L300 98" marker-end="url(#cloud-head)" />
    <path class="edge" d="M550 60L420 98" marker-end="url(#cloud-head)" />
    <path class="edge" d="M360 140V178" marker-end="url(#cloud-head)" />
    <text class="edge-label" x="190" y="92">light I/O</text>
    <text class="edge-label" x="530" y="92">heavy I/O</text>
    <g class="node node--proc"><rect x="60" y="20" width="220" height="40" rx="8" /><text x="170" y="40">your instance</text></g>
    <g class="node node--call"><rect x="440" y="20" width="220" height="40" rx="8" /><text x="550" y="40">neighbor instance</text></g>
    <g class="node node--muted"><rect x="200" y="100" width="320" height="40" rx="8" /><text x="360" y="120">hypervisor</text></g>
    <g class="node node--call"><rect x="180" y="180" width="360" height="40" rx="8" /><text x="360" y="200">shared disks, NIC, CPU caches</text></g>
    <text class="edge-label" x="360" y="244">you see your own wait times, not the queue behind them</text>
  </svg>
  <figcaption>Contention on shared hardware shows up as unexplained latency</figcaption>
</figure>

| Problem | What it means |
|---|---|
| **Performance isolation** | how well the platform keeps one tenant's load from hurting another |
| **Limited observability** | you can't see how busy the physical disks or CPUs really are |

Clues you can see from inside a virtual machine:

- **steal time**: the `st` column in `vmstat` and `top` is CPU time the hypervisor gave to someone else while you were ready to run
- disk latency that rises while your own I/O rate stays flat

Containers share a single kernel, so the same problem appears between containers on one host; cgroup limits are what keep them apart. See [Hypervisors]({{ site.baseurl }}{% link _modules/17-01-hypervisors.md %}), [Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}) and [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}).

> **Key idea:** in the cloud, a performance win cuts the bill right away, but other tenants share your hardware and you can't see them. Watch steal time and latency that your own load doesn't explain.
