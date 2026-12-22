---
title: "Runtime stack"
order: 1
level: runtimes
summary: "What actually starts a container: Docker Engine, containerd, CRI-O, runc and crun, shims, the CRI and the OCI specs, and why every layer is root-owned code you must patch."
topics: ["containerd", "runc", "CRI", "OCI"]
takeaways:
  - "A container starts through a chain of root-owned programs: engine, shim, low-level runtime, kernel."
  - "Engines (Docker Engine, containerd, CRI-O, Podman) manage images; runtimes (runc, crun, `runsc`, Kata) create the process."
  - "CRI is how the kubelet talks to an engine, OCI is the bundle format; that is why you can swap runc for another runtime."
  - "Since Kubernetes 1.24 nodes run containerd or CRI-O, not Docker; use `crictl` on a node instead of `docker ps`."
  - "Keep engine sockets root-only, never mount them, and inventory runtime versions with `kubectl get nodes -o wide`."
---

## Many layers, one process

`docker run` and a Kubernetes Pod both end the same way: one process on the host kernel, wrapped in namespaces, cgroups and a seccomp filter. Between your command and that process sit several programs. Each one runs as root (unless you run rootless), so each one is part of your attack surface. NIST SP 800-190 puts the runtime on its short list of container risks: a flaw in it can let a container attack other containers and the host itself.

The stack splits into two jobs:

| Job | Does | Examples |
|---|---|---|
| **High-level runtime** (engine) | pulls images, unpacks layers, prepares storage and networking, keeps state, talks to clients | Docker Engine (`dockerd`), containerd, CRI-O, Podman |
| **Low-level runtime** | reads one bundle, calls the kernel to create the namespaces, cgroups and mounts, starts the process, then gets out of the way | runc, crun, youki, gVisor's `runsc`, Kata |

Between them sits a **shim**: a tiny process that stays alive as the parent of the container process. It keeps the container running if the engine restarts, holds its stdio open and reports its exit code.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 274" role="img" aria-label="Two paths down the same stack. Docker: the docker CLI talks over a REST API to dockerd, which calls containerd. Kubernetes: the kubelet talks over the CRI to either containerd or CRI-O. Each of those starts a shim, containerd-shim for containerd and conmon for CRI-O, and each shim calls an OCI runtime such as runc or crun. The OCI runtime asks the Linux kernel to create namespaces, cgroups and seccomp filters.">
    <defs><marker id="rt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M101 40H170" marker-end="url(#rt-head)" />
    <path class="edge" d="M270 40H405V60" marker-end="url(#rt-head)" />
    <path class="edge" d="M101 140L330 90" marker-end="url(#rt-head)" />
    <path class="edge" d="M101 160L330 170" marker-end="url(#rt-head)" />
    <path class="edge" d="M480 80H530" marker-end="url(#rt-head)" />
    <path class="edge" d="M480 170H530" marker-end="url(#rt-head)" />
    <path class="edge" d="M630 80L660 115" marker-end="url(#rt-head)" />
    <path class="edge" d="M630 170L660 135" marker-end="url(#rt-head)" />
    <path class="edge" d="M709 145V215" marker-end="url(#rt-head)" />
    <text class="edge-label" x="136" y="28">REST</text>
    <text class="edge-label" x="215" y="100">CRI</text>
    <text class="edge-label" x="215" y="190">CRI</text>
    <g class="node node--muted"><rect x="1" y="20" width="100" height="40" rx="8" /><text x="51" y="40">docker</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="100" height="40" rx="8" /><text x="51" y="150">kubelet</text></g>
    <g class="node node--proc"><rect x="170" y="20" width="100" height="40" rx="8" /><text x="220" y="40">dockerd</text></g>
    <g class="node node--proc"><rect x="330" y="60" width="150" height="40" rx="8" /><text x="405" y="80">containerd</text></g>
    <g class="node node--proc"><rect x="330" y="150" width="150" height="40" rx="8" /><text x="405" y="170">CRI-O</text></g>
    <g class="node node--proc"><rect x="530" y="60" width="100" height="40" rx="8" /><text x="580" y="80">shim</text></g>
    <g class="node node--proc"><rect x="530" y="150" width="100" height="40" rx="8" /><text x="580" y="170">conmon</text></g>
    <g class="node node--ok"><rect x="660" y="105" width="99" height="40" rx="8" /><text x="709" y="125">runc/crun</text></g>
    <g class="node node--call"><rect x="1" y="215" width="758" height="40" rx="8" /><text x="380" y="235">Linux kernel: namespaces, cgroups, seccomp, LSMs</text></g>
  </svg>
  <figcaption>Two front doors, the same bottom: an OCI runtime asks the kernel to build the container</figcaption>
</figure>

## The parts

| Part | What it is | Note |
|---|---|---|
| **Docker Engine** | the daemon `dockerd`, the `docker` CLI and a REST API on a Unix socket | builds images, networks, volumes; delegates running to containerd |
| **containerd** | a CNCF graduated engine: image pull and store, snapshots, tasks | used by Docker, by Kubernetes (its built-in CRI plugin) and by tools such as nerdctl |
| **CRI-O** | an engine built only for Kubernetes: implements the CRI and nothing else | monitors each container with `conmon`; default in OpenShift |
| **Podman** | daemonless engine, no long-running root service; rootless by design | calls crun or runc directly |
| **runc** | the reference OCI runtime, written in Go; originally extracted from Docker | the default nearly everywhere |
| **crun** | an OCI runtime in C: smaller and faster to start, lower memory | the default in Podman on Fedora and RHEL |
| **youki** | an OCI runtime in Rust | young; memory-safe language is the draw |
| **shim** | `containerd-shim-runc-v2` for containerd (one shim per Pod in Kubernetes); `conmon` for CRI-O | stays as the container's parent |

## Two standards hold it together

- **CRI (Container Runtime Interface)** is a gRPC API the kubelet speaks to an engine: one service for Pods and containers (`RunPodSandbox`, `CreateContainer`, `StartContainer`), one for images. Any engine that implements it can serve Kubernetes.
- **OCI (Open Container Initiative)** has three specs: the **image** spec (layers and manifest), the **distribution** spec (how registries serve them) and the **runtime** spec. The runtime spec defines a **bundle**: a root filesystem directory plus a `config.json` that lists namespaces, mounts, capabilities, seccomp rules, cgroup limits and the command to run. Every low-level runtime takes the same bundle, which is why you can swap runc for crun, gVisor or Kata without changing the image.

> **Note:** until Kubernetes 1.24 the kubelet had a built-in adapter called **dockershim** that spoke to Docker Engine. It was deprecated in 1.20 and removed in 1.24. Images built with Docker still run unchanged, because they are OCI images. What changed is the node: Kubernetes nodes now run containerd or CRI-O, and `docker ps` on a node shows nothing. Use `crictl` instead.

## Looking at your own stack

```
{% raw %}docker info --format '{{.DefaultRuntime}}'{% endraw %}
runc
docker info | grep -i runtimes
 Runtimes: io.containerd.runc.v2 runc
```

On a Kubernetes node, `crictl` talks to the CRI socket of whichever engine runs there:

| Command | Shows |
|---|---|
| `crictl info` | the engine, its runtime handlers and CNI configuration |
| `crictl pods` | Pod sandboxes on this node |
| `crictl ps` | running containers |
| `crictl inspect ID` | the container's OCI spec: capabilities, mounts, seccomp, namespaces |

Run `docker run --runtime=nosuch alpine true` and the daemon answers `unknown or invalid runtime name`: a low-level runtime must be registered by name first. Docker takes it from `/etc/docker/daemon.json`:

```
{ "runtimes": { "runsc": { "path": "/usr/local/bin/runsc" } } }
```

and then `docker run --runtime=runsc ...` selects it per container. containerd does the same with a *runtime handler*; the sandbox modules later in this section show it for gVisor and Kata.

## Why this matters for security

| Layer | What goes wrong | Countermeasure |
|---|---|---|
| runc, crun | a bug in how it sets up the container lets the container reach the host (examples in the next module) | patch quickly; run rootless or with user namespaces so a breakout lands as a normal user |
| engine socket (`docker.sock`, containerd's and CRI-O's sockets) | whoever can write to it can start a privileged container: that is root on the host | keep the sockets root-only; never mount them into containers |
| engine and shim | they hold your containers' stdio, secrets passed as env, and image layers | patch; restrict who logs in to nodes |
| node config | Kubernetes does not apply the runtime's default seccomp profile unless told to | enable the kubelet's seccomp default or set `RuntimeDefault` per Pod; see the Linux isolation section |
| inventory | you cannot patch what you do not know you run | list the runtime version of every node (`kubectl get nodes -o wide` shows the container runtime and its version) |

> **Key idea:** a container is started by a chain (engine, shim, OCI runtime, kernel) of root-owned programs speaking two standards, CRI and OCI; know which ones run on your nodes, because each is code that must be patched and each can be swapped for a stronger runtime.
