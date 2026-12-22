---
title: "Container hosts"
order: 1
level: host-and-ops
summary: "The host is the floor under every container: why a small container-only OS beats a general-purpose one, how Bottlerocket, Flatcar and Talos work, and how to keep workloads and people apart."
topics: ["host OS", "Bottlerocket", "Talos", "segregation"]
takeaways:
  - "The host is the one component whose compromise breaks every container on it; NIST lists five host risks."
  - "Use a minimal container OS with an immutable root, no package manager, atomic A/B updates and API-driven config."
  - "Bottlerocket, Flatcar, Talos (no SSH, no shell), Fedora CoreOS and Google COS are container OSes; check old guides."
  - "If you cannot switch, install only the runtime, avoid password SSH, log logins, and replace nodes instead of patching by hand."
  - "Put workloads of different sensitivity on different hosts: separate accounts, node pools with taints, or sandboxed runtimes."
---

## The floor under every container

Every container on a machine shares one kernel with the host (see [Containers]({{ site.baseurl }}{% link _modules/17-02-containers.md %}) in the Linux course). So the host is the one component whose compromise breaks **all** the containers on it, and the one a container escape ends up on. NIST SP 800-190 lists five host risks:

| Risk | What goes wrong | Countermeasure |
|---|---|---|
| **Large attack surface** | every extra service, library and package is a way in, and something to patch | a minimal, container-only OS; if you can't, harden a general OS and remove everything that is not needed to run containers |
| **Shared kernel** | a kernel bug is reachable from every container, so isolation is weaker than between VMs | patch the kernel fast, add seccomp and MAC (see the Linux isolation section), sandbox the risky workloads |
| **Host component bugs** | the crypto libraries, init system and runtime on the host have CVEs too | one tool that lists the versions of every host component and flags old ones |
| **Wrong user access** | people log in to the host and run `docker` or `crictl` there, with power over every container | no interactive logins; manage through the orchestrator; audit every login and every `sudo` |
| **File system tampering** | a container that mounts `/etc`, `/var/run/docker.sock` or `/` can rewrite the host | forbid sensitive host mounts by policy and check what is mounted |

> **Note:** a host that gets root through a container is a host where the attacker owns the container runtime, the logs and the credentials of every neighbour. Treat host compromise as "every workload on this node is compromised".

## General OS or container OS

A general-purpose server OS is built to run anything: it ships a shell, a package manager, compilers, scripting languages, mail and print daemons. A **container-optimized OS** keeps only what is needed to boot, run a container runtime and take its configuration from outside.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 292" role="img" aria-label="Two stacks side by side. A general-purpose host runs many services next to the container runtime: sshd, cron and mail daemons, a package manager and compilers, language runtimes and libraries, and then the container runtime. A container-optimized host runs only the container runtime, an API agent with no SSH, a read-only verified root file system, and atomic A/B image updates.">
    <text class="edge-label" x="190" y="14">general-purpose host</text>
    <text class="edge-label" x="570" y="14">container-optimized host</text>
    <g class="node node--call"><rect x="10" y="30" width="360" height="44" rx="8" /><text x="190" y="52">sshd, cron, mail, print daemons</text></g>
    <g class="node node--call"><rect x="10" y="86" width="360" height="44" rx="8" /><text x="190" y="108">package manager, compilers</text></g>
    <g class="node node--call"><rect x="10" y="142" width="360" height="44" rx="8" /><text x="190" y="164">Python, Perl, many libraries</text></g>
    <g class="node node--proc"><rect x="10" y="198" width="360" height="44" rx="8" /><text x="190" y="220">container runtime</text></g>
    <g class="node node--proc"><rect x="390" y="30" width="360" height="44" rx="8" /><text x="570" y="52">container runtime</text></g>
    <g class="node node--ok"><rect x="390" y="86" width="360" height="44" rx="8" /><text x="570" y="108">API agent, no SSH, no shell</text></g>
    <g class="node node--ok"><rect x="390" y="142" width="360" height="44" rx="8" /><text x="570" y="164">read-only, verified root fs</text></g>
    <g class="node node--ok"><rect x="390" y="198" width="360" height="44" rx="8" /><text x="570" y="220">whole-image A/B updates</text></g>
    <text class="edge-label" x="190" y="272">patched package by package, drifts</text>
    <text class="edge-label" x="570" y="272">replaced as one image, identical</text>
  </svg>
  <figcaption>Amber is attack surface the containers do not need; teal is what a container OS adds instead</figcaption>
</figure>

Common traits of these OSes:

- **Immutable root.** The system partition is mounted read-only, often verified block by block with **dm-verity**. An attacker who gets root still cannot persistently change system binaries.
- **No package manager, often no shell.** There is nothing to `apt install` and little to live off.
- **Atomic updates.** The OS is replaced as a whole image, usually into a second (A/B) partition, with rollback if the new one does not boot.
- **Declarative configuration.** Settings come in at first boot or through an API, not through someone editing files.

| OS | Maker | Notable design choices |
|---|---|---|
| **Bottlerocket** | AWS | written for running containers; read-only root with dm-verity; SELinux enforcing; settings through an API; no SSH by default (an optional admin container for break-glass access); A/B image updates |
| **Flatcar Container Linux** | community project, a CNCF project, continuing the original CoreOS Container Linux | read-only `/usr`; Ignition for first-boot provisioning; A/B partitions with an update agent |
| **Talos Linux** | Sidero Labs | built only for Kubernetes; **no SSH and no shell at all**; everything through a mutually authenticated gRPC API and `talosctl`; immutable image |
| **Fedora CoreOS** and **Red Hat CoreOS** | Fedora project, Red Hat | image-based updates with rpm-ostree; Ignition; Red Hat CoreOS is the node OS of OpenShift |
| **Container-Optimized OS** | Google | the default node image on GKE; read-only root and a locked-down set of packages |

> **Note:** CoreOS Container Linux, the OS NIST and many older books mean by "a container-specific OS", reached end of life in May 2020. Flatcar and Fedora CoreOS are its descendants. Project Atomic's Atomic Host is gone as well. Always check that an OS in an old guide is still maintained.

A container OS is not magic. It still has a kernel and a runtime, and both still get CVEs, so you still patch (next module). What you gain is a smaller target, no drift between nodes, and a break-glass story that is an API call instead of an SSH key.

### What if you cannot switch

On Ubuntu, Debian or RHEL nodes, get as close as you can:

- install only the runtime and what the cluster agent needs; remove the rest, and do not run other apps on the host next to containers
- turn off password SSH; use short-lived certificates or a session service, and log every login (see [Auditing & detection]({{ site.baseurl }}{% link _ctr/06-04-auditing-and-detection.md %}))
- build nodes from one image (Packer or similar) and replace them instead of patching by hand
- run a hardening benchmark (CIS) on the node image

## Segregate by sensitivity

Mouat's rule, repeated by NIST: put workloads of different sensitivity on **different hosts**. If a breakout happens, the attacker lands on a machine that holds only things of the same trust level.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 194" role="img" aria-label="Three groups of hosts. Internet-facing web containers run on host group A. Internal services run on host group B. Payment and key-handling containers run on a separate host group C. A breakout from a web container reaches only group A; the dashed lines to B and C are blocked.">
    <defs><marker id="ch-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="30" width="190" height="64" rx="8" /><text x="96" y="52">hosts A</text><text x="96" y="76">public web</text></g>
    <g class="node node--proc"><rect x="255" y="30" width="190" height="64" rx="8" /><text x="350" y="52">hosts B</text><text x="350" y="76">internal services</text></g>
    <g class="node node--ok"><rect x="509" y="30" width="190" height="64" rx="8" /><text x="604" y="52">hosts C</text><text x="604" y="76">payments, keys</text></g>
    <g class="node node--muted"><rect x="1" y="140" width="190" height="44" rx="8" /><text x="96" y="162">escape lands here</text></g>
    <path class="edge" d="M96 94V140" marker-end="url(#ch-head)" />
    <path class="edge" d="M191 62H255" stroke-dasharray="6 5" />
    <path class="edge" d="M445 62H509" stroke-dasharray="6 5" />
    <text class="edge-label" x="223" y="20">blocked</text>
    <text class="edge-label" x="477" y="20">blocked</text>
  </svg>
  <figcaption>A kernel escape from a public web container stays inside its own host group</figcaption>
</figure>

Practical forms, from strongest to weakest:

1. **Separate accounts or clusters** per environment and per trust level (production never shares nodes with CI or development).
2. **Separate node pools** in one cluster, with taints and node selectors so sensitive pods land only on their pool (the scheduling side is in the Network & multitenancy section).
3. **Sandboxed runtimes** (gVisor, Kata Containers) for untrusted code on shared nodes, see the Runtimes & sandboxes section.

Separate hosts also limit denial of service: a tenant who eats all memory on a host only hurts neighbours of the same group.

> **Key idea:** pick a minimal, immutable, API-managed host OS, keep people off it, never run non-container workloads beside containers, and place workloads of different sensitivity on different hosts so that one escape stays small.
