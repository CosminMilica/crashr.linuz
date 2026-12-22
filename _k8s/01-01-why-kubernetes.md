---
title: "Why Kubernetes"
order: 1
level: what-is-kubernetes
summary: "The problem Kubernetes solves once you run many containers, what it gives you, and what it deliberately leaves to other tools."
topics: ["orchestration", "K8s", "scope", "PaaS"]
takeaways:
  - "Containers are cheap, so you run many: placement, healing, scaling and rollouts become the hard part."
  - "Kubernetes automates that work: discovery, self-healing, bin packing, rollouts, scaling, config."
  - "It is a base for building a platform, not a finished PaaS: builds, monitoring and databases are your choice."
  - "It does not run a fixed workflow: independent control loops keep nudging reality toward what you declared."
---

## The problem with many containers

One container on one laptop is easy. A real service is dozens of containers on several machines, and you need answers to questions a single `docker run` never raises:

- A container crashes at 3 a.m. Who starts a new one?
- Traffic doubles. Who adds copies, and who spreads requests over them?
- You ship version 2. How do you replace the old copies without downtime, and go back if it is bad?
- Ten machines, forty containers. Which container goes on which machine?

**Kubernetes** (also written **K8s**: "K", the eight letters in between, "s") is an open source system that answers these questions for you. The name is Greek for "helmsman". Google released the project in 2014, building on years of running its own workloads in production.

## How we got here

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 124" role="img" aria-label="Three eras of deployment from left to right. Physical servers: one app per server wastes hardware, but apps on one server fight over resources. Virtual machines: many isolated machines on one server, but each carries a full operating system. Containers: isolated processes that share the host kernel, light and portable.">
    <defs><marker id="why-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="20" width="200" height="60" rx="8" /><text x="100" y="40">Physical servers</text><text x="100" y="62">no boundaries</text></g>
    <g class="node node--muted"><rect x="270" y="20" width="200" height="60" rx="8" /><text x="370" y="40">Virtual machines</text><text x="370" y="62">a full OS each</text></g>
    <g class="node node--proc"><rect x="540" y="20" width="200" height="60" rx="8" /><text x="640" y="40">Containers</text><text x="640" y="62">shared kernel</text></g>
    <path class="edge" d="M200 50H268" marker-end="url(#why-head)" />
    <path class="edge" d="M470 50H538" marker-end="url(#why-head)" />
    <text class="edge-label" x="235" y="104">isolation</text>
    <text class="edge-label" x="505" y="104">lightweight</text>
  </svg>
  <figcaption>Each era fixed a problem of the one before; containers are light enough that you end up with a lot of them</figcaption>
</figure>

1. **Physical servers.** Apps on the same machine compete for CPU and memory, and one greedy app starves the others. Giving each app its own server avoids that, but leaves hardware idle and costs a lot.
2. **Virtual machines.** Many isolated machines share one server. Better use of hardware, but every VM runs a whole operating system.
3. **Containers.** Isolated processes that share the host's kernel (how that works: [What is a container]({{ site.baseurl }}{% link _ctr/01-01-what-is-a-container.md %}) and, for namespaces and cgroups, the Linux course). They start in a moment, run the same on a laptop and in the cloud, and let you build the image once at release time rather than at deploy time.

Containers are cheap, so you run many. That creates the scheduling, healing and rollout work above, and it is the work Kubernetes automates.

## What you get

| Capability | In one line |
|---|---|
| Service discovery and load balancing | a stable DNS name and address in front of changing containers, with traffic spread across them |
| Storage orchestration | mount local disks or cloud storage into containers on demand |
| Rollouts and rollbacks | you describe the new state, the cluster moves there at a controlled pace |
| Bin packing | you state what each container needs; the scheduler fits them onto your machines |
| Self-healing | failed containers are restarted, and ones that fail a health check get no traffic |
| Configuration and secrets | passwords and settings change without rebuilding images |
| Batch work | run-to-completion jobs and scheduled jobs, not only long-running services |
| Horizontal scaling | more or fewer copies, by hand or automatically from a metric |
| Dual-stack networking | IPv4 and IPv6 addresses for Pods and Services |
| Extensibility | add new kinds of objects and behaviour without changing Kubernetes itself |

Later sections of this course cover each of these in turn.

## What it is not

Kubernetes is a platform to build platforms on, not a finished PaaS. It works at the container level, so it offers the common PaaS basics (deploy, scale, balance load), but each of them is optional and replaceable.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Around the cluster</span><span class="stack-mode">you choose</span></div>
    <ul><li>Build and CI/CD, logging, monitoring and alerting, databases, message buses, caches, configuration languages and templating.</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Kubernetes</span><span class="stack-mode">what this course covers</span></div>
    <ul><li>Running, placing, connecting, scaling and updating containers, from a declarative API.</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Machines</span><span class="stack-mode">below it</span></div>
    <ul><li>Servers, VMs, disks and networks. Kubernetes does not install or repair the operating system.</li></ul>
  </div>
  <figcaption>Kubernetes sits in the middle: tools above it feed it, machines below it carry it</figcaption>
</figure>

| It does not... | So you bring |
|---|---|
| build your code or deploy source code | a CI system; see [Continuous Integration & Delivery]({{ site.baseurl }}{% link _cicd/01-01-path-of-a-change.md %}) |
| ship middleware, databases, caches or storage clusters | your own (they can run *on* Kubernetes) |
| pick logging, monitoring and alerting | tools you install; Kubernetes offers hooks to collect metrics and logs |
| require a configuration language | any tool that produces its declarative objects |
| manage the machines themselves | OS patching and node provisioning |
| limit what you run | nothing: if it runs in a container, it can run here |

It is also more than an "orchestrator". Orchestration means running a fixed workflow: do A, then B, then C. Kubernetes instead runs many independent control loops that each keep nudging reality toward the state you declared. It does not matter how the system gets from A to C, and no central script has to drive it. The next lessons show how that works.

> **Key idea:** containers are cheap, so you end up with many, and Kubernetes automates the work that creates (placement, healing, scaling, rollouts, discovery). It is a base for building a platform, not a full PaaS: builds, monitoring and data services stay your choice.
