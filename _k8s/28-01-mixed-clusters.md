---
title: "Mixed clusters"
order: 1
level: windows
summary: "How Windows fits into Kubernetes: a Linux control plane, Windows worker nodes, process isolation only, supported Windows Server versions and what a node needs."
topics: ["Windows nodes", "process isolation", "kubernetes.io/os", "pause image"]
takeaways:
  - "The control plane runs on Linux only; Windows nodes join as workers in the same cluster."
  - "Windows containers use process isolation only, share the host kernel, and a Pod holds Windows or Linux containers, never a mix."
  - "The image's Windows build must match the host, such as `ltsc2022` on a Windows Server 2022 node."
  - "Windows images are large, from about 300 MB to over 10 GB, so plan disk accordingly."
  - "Probes, hooks, ConfigMaps, Deployments and Services behave as on Linux; HugePages, privileged and host namespaces do not."
---

## Why run Windows in Kubernetes

Many companies still run .NET Framework services, IIS sites and other programs that only work on Windows. A Windows container packages such a program with its dependencies, just as a Linux container does for a Linux one. Kubernetes can schedule both kinds, so you do not need a second orchestrator for the Windows part of your estate.

You do this by adding **Windows worker nodes** to a cluster. The rest of the course applies unchanged: Pods, Deployments, Services, probes and `kubectl` look the same. This section is about the places where they do not.

## One control plane, two kinds of worker

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="A cluster with a Linux control plane at the top and two groups of workers below it. On the left, Linux worker nodes run Linux Pods. On the right, Windows worker nodes run Windows Pods. A dashed muted box at the bottom says a single Pod cannot mix Linux and Windows containers.">
    <defs><marker id="mc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="190" y="6" width="320" height="50" rx="8" /><text x="350" y="26">control plane</text><text x="350" y="44">Linux only</text></g>
    <g class="node node--proc"><rect x="20" y="100" width="300" height="56" rx="8" /><text x="170" y="122">Linux worker nodes</text><text x="170" y="142">Linux Pods</text></g>
    <g class="node node--ok"><rect x="380" y="100" width="300" height="56" rx="8" /><text x="530" y="122">Windows worker nodes</text><text x="530" y="142">Windows Pods</text></g>
    <g class="node node--muted"><rect x="150" y="196" width="400" height="44" rx="8" /><text x="350" y="223">one Pod = one OS, never both</text></g>
    <path class="edge" d="M270 56L170 100" marker-end="url(#mc-head)" />
    <path class="edge" d="M430 56L530 100" marker-end="url(#mc-head)" />
    <text class="edge-label" x="180" y="82">kubelet</text>
    <text class="edge-label" x="518" y="82">kubelet</text>
  </svg>
  <figcaption>The control plane is always Linux; workers can be either, and every Pod lands on one node of one OS</figcaption>
</figure>

| Rule | Detail |
|---|---|
| Control plane | Runs on Linux only. You cannot make a Windows control plane node. |
| Workers | Linux and Windows nodes can sit in the same cluster. |
| Windows versions | Windows Server 2022 and Windows Server 2025 (the LTSC releases) |
| Isolation | **Process isolation** only. Hyper-V isolated containers are not supported. |
| Pod contents | A Pod holds Windows containers or Linux containers, not a mix, because it runs on one node. |

In this section, "Windows container" always means a process-isolated one. Process isolation means the container shares the host's Windows kernel, as a Linux container shares the Linux kernel. The container's view of the system is narrowed, but the kernel is the node's.

## The version match rule

A Windows container shares the host kernel, so the image's Windows build has to agree with the host's. A node on Windows Server 2022 runs images built for 2022, and a 2025 node runs images built for 2025. In a cluster with both, you must steer each Pod to a node of the right build: the next module shows how.

Image tags usually carry the release, for example `ltsc2022`. Images are also large compared with Linux ones: a single image can range from about 300 MB to more than 10 GB, depending on the base (Nano Server is small, Server Core is large).

## What a Windows node needs

| Item | Notes |
|---|---|
| Container runtime | containerd (stable for Windows since v1.20, version 1.4.0 or later) or Mirantis Container Runtime |
| kubelet and kube-proxy | Windows builds of the same components that run on Linux |
| A CNI plugin | one that supports Windows: the networking module lists them |
| Pause image | the infrastructure container that holds the Pod's network setup; see below |
| Sizing | as a starting point, 4 or more CPU cores, 8 GB of RAM and 50 GB of free disk. These are defaults, not minimums |

On disk, remember that every Windows image is big, and that `C:` inside a container reports a virtual size of 20 GB by default. That is the size one container may grow to on local storage, not space already used.

If you do not need a desktop, install Windows Server without the Desktop Experience (Server Core): it leaves more of the machine to your workloads.

### The pause image

Like a Linux Pod, a Windows Pod starts with a small **pause** container that owns the Pod's network endpoint, so app containers can crash and restart without losing their IP address. The docs recommend `registry.k8s.io/pause:3.6`, a multi-architecture image that includes Windows. Microsoft publishes the same image, built from the same source, as `mcr.microsoft.com/oss/kubernetes/pause:3.6`, with its Windows binaries signed (Authenticode). The project suggests that one for production environments that require signed binaries.

## Behaves the same

From the API's point of view these work on Windows as they do on Linux:

- Pod `status` fields, several containers per Pod with shared volumes and a shared network;
- readiness, liveness and startup probes;
- `postStart` and `preStop` hooks;
- ConfigMaps and Secrets, as environment variables or volumes;
- `emptyDir` volumes and named pipe mounts from the host;
- resource limits;
- ReplicaSet, Deployment, StatefulSet, DaemonSet, Job, CronJob and ReplicationController;
- Services of all four types, `kubectl exec`, metrics, horizontal Pod autoscaling, resource quotas and scheduler preemption.

The rest of the section is the list of things that are missing or different. A short version: no HugePages, no privileged containers, no host namespaces, no Linux security features, a different network and storage stack, and different resource behaviour.

> **Note:** the node problem detector has only preliminary Windows support. For checking a new Windows setup, the project publishes a Windows Operational Readiness test suite; it covers Windows-only and mixed Linux and Windows clusters.

> **Key idea:** a Windows node is a worker in a Linux-controlled cluster. It runs process-isolated containers whose Windows build must match the host's, and it supports the usual objects with a known list of exceptions.
