---
title: "Auditing & detection"
order: 4
level: host-and-ops
summary: "What to log on a container host, how to find rogue containers and drift, and how eBPF tools such as Falco and Tetragon watch syscalls from the kernel and alert or block."
topics: ["audit", "rogue containers", "Falco", "Tetragon"]
takeaways:
  - "Audit compares what runs with what was planned; detection watches live behaviour; both must log off the host."
  - "`docker diff NAME` lists added, changed and deleted files against the image; with a read-only root it should print nothing."
  - "Log SSH, `sudo`, engine activity and `auditd` writes to Docker files; `docker events` streams the container lifecycle."
  - "Rogue containers are found by tying every creation to an owner, using admission control, and diffing reality against the pipeline."
  - "eBPF tools see syscalls from the kernel: Falco detects, Tetragon can also block; alert first and tune before enforcing."
---

## Two jobs: audit and detect

**Auditing** checks, on a schedule, that what runs is what you meant to run. **Detection** watches live behaviour and raises an alarm when something odd happens. You need both, and both must send their data **off the host**: an attacker with root on the node can edit local logs.

## Audit: is everything as planned

Containers make auditing easier than on classic servers, because each one starts from a known image. Mouat's point: instead of logging in to each container, compare it with its image and check the image.

| Check | How |
|---|---|
| Which images run, and are they current? | list them (`docker ps --format '{% raw %}{{.Image}}{% endraw %}'`), match against your registry and scanner results |
| Did a container change since it started? | `docker diff NAME` lists files **A**dded, **C**hanged and **D**eleted against the image; with a read-only root it should print nothing |
| Is the host configured safely? | run a benchmark (CIS Docker or Kubernetes benchmarks, `docker-bench-security`, `kube-bench`), see the Running containers section |
| Who can reach the engine? | members of the `docker` group, and anything mounting `/var/run/docker.sock`, are root-equivalent: list them |
| Are volumes clean? | `docker diff` does not see volumes; audit each mounted directory separately |

Run these from automation and keep the output; one manual audit a year finds nothing.

### What to log on the host

- **Logins and privilege use**: SSH logins, `sudo`, `su`. A person logging in to a node and running container commands should stand out, because the normal path is the orchestrator.
- **Engine and runtime activity**: Docker daemon and containerd logs in `journald`, plus the API audit trail (in Kubernetes the audit log of the API server, covered in the Detection & operations section).
- **Changes to critical files**, with `auditd`. Typical rules for a Docker host:

```
-w /usr/bin/dockerd -p wa -k docker
-w /etc/docker -p wa -k docker
-w /var/run/docker.sock -p wa -k docker
-w /etc/containerd -p wa -k containerd
```

  They log writes and attribute changes (`-p wa`) to these paths under the key shown; read them with `ausearch -k docker`.
- **Container output** with a logging driver or a node agent that ships stdout and stderr to a central store. See [Watching containers]({{ site.baseurl }}{% link _perf/11-06-watching-containers.md %}) for the per-container view of a host.
- **Container lifecycle events**: `docker events --filter type=container` streams every create, start, die and exec.

## Rogue containers

A **rogue container** is one nobody planned: a developer's test run left on a shared host, a debug pod that stayed for months, or an attacker's cryptominer. It escaped scanning and configuration review, and nobody patches it. NIST's countermeasures:

1. **Separate environments** for development, test and production, each with its own access rules.
2. **Tie every container creation to a person or pipeline identity** and log it, so each running container has an owner.
3. **Admission control**: refuse images that are unscanned, unsigned or from the wrong registry before they start (in Kubernetes: Pod Security Admission, Kyverno, Gatekeeper; see the Pod security section).
4. **Compare reality with the plan**: regularly diff "what is running" against "what the deployment pipeline created". Anything extra is rogue until proven otherwise. Look for missing owner labels, odd image names, `latest` tags and containers started directly on a node.

## Runtime detection with eBPF

Log files tell you what an application chose to say. An attacker does not cooperate. A better source is the kernel: every `execve`, file open, connect and `setuid` call passes through it, whatever the container's language or whether it logs. **eBPF** (see [Linux & BPF]({{ site.baseurl }}{% link _perf/03-05-linux-and-bpf.md %}), [BCC tools]({{ site.baseurl }}{% link _perf/15-01-bcc-tools.md %}) and [bpftrace one-liners]({{ site.baseurl }}{% link _perf/15-02-bpftrace-one-liners.md %})) lets a tool attach small, verified programs to those events with low overhead, and no change to the container.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 144" role="img" aria-label="Runtime detection pipeline. A container makes a system call. An eBPF program in the kernel sees the event and adds container and Kubernetes metadata. A user-space rules engine compares it with policy. It then either alerts, sending to a log pipeline, SIEM or chat, or enforces in the kernel by killing the process or denying the call.">
    <defs><marker id="ad-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="30" width="136" height="44" rx="8" /><text x="69" y="52">container</text></g>
    <g class="node node--call"><rect x="177" y="30" width="176" height="44" rx="8" /><text x="265" y="52">eBPF in kernel</text></g>
    <g class="node node--proc"><rect x="393" y="30" width="156" height="44" rx="8" /><text x="471" y="52">rules engine</text></g>
    <g class="node node--ok"><rect x="589" y="10" width="170" height="44" rx="8" /><text x="674" y="32">alert: log, SIEM</text></g>
    <g class="node node--ok"><rect x="589" y="80" width="170" height="44" rx="8" /><text x="674" y="102">block: kill, deny</text></g>
    <path class="edge" d="M137 52H177" marker-end="url(#ad-head)" />
    <path class="edge" d="M353 52H393" marker-end="url(#ad-head)" />
    <path class="edge" d="M549 52L589 32" marker-end="url(#ad-head)" />
    <path class="edge" d="M549 52L589 102" marker-end="url(#ad-head)" />
    <text class="edge-label" x="157" y="22">syscall</text>
    <text class="edge-label" x="373" y="22">event</text>
    <text class="edge-label" x="265" y="104">+ container, pod, image</text>
  </svg>
  <figcaption>The kernel sees what the app hides; the rules decide whether to shout or to stop</figcaption>
</figure>

| Tool | What it is | Notes |
|---|---|---|
| **Falco** | CNCF graduated project, the standard open-source runtime detector | YAML rules over syscall and plugin events; ships a default rule set; a modern eBPF driver (no kernel module to build); forwards alerts with Falcosidekick; **detects**, does not block |
| **Tetragon** | eBPF observability and enforcement from the Cilium project | `TracingPolicy` objects in Kubernetes; sees process execution, file and network events with pod identity; can **kill the process or override the call in the kernel**, not only report |
| **Tracee** | Aqua Security's open-source eBPF runtime tool | collects kernel events and matches them against behaviour signatures |
| **Commercial agents** | EDR and cloud-security products | same idea, plus fleet management, response and support |

A Falco rule is short. This one flags a shell started inside a container:

```yaml
- rule: Shell started in a container
  desc: A shell was spawned inside a container, often a sign of an intruder
  condition: spawned_process and container and proc.name in (bash, sh, zsh)
  output: >
    Shell in container (user=%user.name container=%container.name
    image=%container.image.repository cmd=%proc.cmdline)
  priority: WARNING
```

`spawned_process` and `container` are macros that come with the default rules. What to watch for in practice:

- a shell or package manager in a container that never ran one (the image is immutable, so this is rarely legitimate)
- a write below `/bin`, `/usr` or `/etc`, or any change to a read-only image
- an outbound connection to an unexpected address, or to a mining pool
- reads of `/etc/shadow`, service-account tokens, or cloud metadata (`169.254.169.254`)
- `mount`, `nsenter`, `unshare`, loading a kernel module, or `ptrace`: the toolkit of an escape
- a container start with `--privileged`, host PID or a host mount

> **Note:** a detector is only as good as its tuning. The base-rate problem is real: a rule that fires 500 times a day on legitimate admin work is ignored on day two. Start in alert mode, tune per workload, then decide what is worth blocking. See [Intrusion detection]({{ site.baseurl }}{% link _sec/21-07-intrusion-detection.md %}) for why false alarms dominate.

> **Note:** enforcement in the kernel is powerful and risky: a wrong policy can kill your database. Test in a staging cluster and block only well-understood behaviour. Runtime detection also needs a fairly recent kernel with BTF; check your node image against the tool's requirements.

Kubernetes-specific detection (audit log pipelines, cluster-level policies and alert routing) is in the Detection & operations section.

> **Key idea:** audit by comparing what runs with what was planned (image, `docker diff`, owner labels), log off-host, and use eBPF-based tools such as Falco and Tetragon to watch syscalls from the kernel, alerting first and blocking only what you have tested.
