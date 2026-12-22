---
title: "What to worry about"
order: 3
level: container-basics
summary: "The classic container threats (kernel exploits, DoS, breakouts, poisoned images, leaked secrets), what is not namespaced, and the two principles that answer them."
topics: ["breakout", "defense in depth", "least privilege", "threats"]
takeaways:
  - "Five classic threats: kernel exploit, denial of service, container breakout, poisoned image, leaked secrets."
  - "Control-plane access is root: whoever reaches the Docker socket or Kubernetes API can start containers on the host."
  - "By default UID 0 in a container is UID 0 on the host; kernel, modules, wall clock and devices are not namespaced."
  - "Root without `CAP_SYS_TIME` cannot even run `date -s`; root in a container is weaker than host root."
  - "Stack independent layers and give each piece least privilege; put workloads of different sensitivity on different hosts."
---

## Five classic threats

| Threat | What goes wrong | First countermeasure |
|---|---|---|
| **Kernel exploit** | containers share the kernel, so a kernel bug reachable from inside a container affects the host and every neighbour. A kernel panic takes all containers down | patch the kernel; cut the syscalls a container may call (seccomp); sandbox hostile workloads |
| **Denial of service** | one container eats memory, CPU, processes, disk or file descriptors until the others starve | cgroup limits on every container |
| **Container breakout** | an attacker inside a container gets to the host or another container, through a bug or a loose configuration. If the container ran as root without a user namespace, they arrive as root | run as non-root, drop privileges, user namespaces, never `--privileged` |
| **Poisoned image** | you run an image that is tampered with, comes from an unknown source, or carries known-vulnerable software | trusted registries, scanning, pinning by digest, signatures |
| **Leaked secrets** | containers need passwords and API keys, and they start and stop all day, so secrets travel far and often. Anyone who reads one gets the service | never bake secrets into images; inject at run time; rotate |

Break-outs deserve the right attitude: **assume they are unlikely but possible**, and arrange the system so that one breakout does not end the game.

Two more threats come up constantly in practice, and the older literature only half covers them:

| Threat | What goes wrong | Countermeasure |
|---|---|---|
| **Control-plane access** | whoever can talk to the Docker daemon (`/var/run/docker.sock`, or its TCP port) or to the Kubernetes API can start containers, and so has root on the host | never expose the socket or an unauthenticated API; treat the `docker` group as root |
| **Supply chain** | a malicious or hijacked base image, package or build step ends up in your image without anyone noticing | pin and verify; the Supply chain section goes deep |

> **Note:** "Docker privileges equal root." A user who may run containers can mount the whole host filesystem into one (`docker run -v /:/host ...`) and read or change anything. Giving someone the Docker socket gives them root on that machine.

## Containers do not contain everything

Isolation is built from namespaces and cgroups, and some things are simply not covered. The Linux isolation section has the full list. The ones to remember from the start:

| Resource | Is it separate per container? |
|---|---|
| process IDs, mounts, network stack, hostname, IPC | yes, each has a namespace |
| **user IDs** | only if a user namespace is used. By default UID 0 in the container is UID 0 on the host |
| **the kernel and its modules** | no. Loading a module (needs `CAP_SYS_MODULE`) affects everyone |
| **the wall clock** | no. A *time namespace* (kernel 5.6 and later) offsets only the monotonic and boot clocks. Setting the system time needs `CAP_SYS_TIME`, which is off by default |
| **kernel keyring** | keys are grouped by UID. Docker's default seccomp profile blocks the keyring syscalls |
| **devices** | no, unless you pass `--device` or `--privileged` |
| parts of `/proc` and `/sys` | partly; the runtime masks the most dangerous paths |

You can see two defences at once, even as root inside the container:

```
$ docker run --rm alpine:3.22 date -s "2030-01-01"
date: can't set date: Operation not permitted
```

Root without `CAP_SYS_TIME` cannot change the clock. "Root in a container" is a much weaker thing than root on the host, until someone adds `--privileged`.

## Defense in depth

You cannot make any single layer perfect, so stack several. If an attacker gets through one, the next stops or slows them and a monitor sees the attempt.

<figure class="flow" style="--w: 704px">
  <svg viewBox="-2 -2 704 304" role="img" aria-label="Four nested rectangles. The outermost is the network with firewalls and monitoring. Inside it is the host or VM with a patched kernel. Inside that is the container boundary with capabilities, seccomp, security modules and resource limits. At the centre is the process, running as a non-root user from a minimal image.">
    <g class="node node--muted"><rect x="1" y="1" width="698" height="298" rx="12" /><text x="350" y="20">network: firewalls, segmentation, monitoring and alerts</text></g>
    <g class="node node--proc"><rect x="21" y="42" width="658" height="238" rx="12" /><text x="350" y="62">host or VM: patched kernel, one sensitivity level per host</text></g>
    <g class="node node--call"><rect x="41" y="84" width="618" height="178" rx="12" /><text x="350" y="104">container: drop caps, seccomp, AppArmor or SELinux, limits</text></g>
    <g class="node node--ok"><rect x="61" y="126" width="578" height="116" rx="12" /><text x="350" y="146">process: non-root user, read-only filesystem,</text><text x="350" y="172">minimal image, no secrets in the image</text></g>
    <text class="edge-label" x="350" y="222">the attacker has to get through every ring</text>
  </svg>
  <figcaption>Each ring assumes the one inside it can fail</figcaption>
</figure>

The example in practice: your containers run inside VMs, so a breakout lands in a VM and not on a bare host; firewalls limit which containers can be reached; monitoring raises an alarm on strange behaviour.

## Least privilege

Each process and container gets **only the rights and resources it needs**, so a compromised one can do little. For containers this becomes a short list of habits, each taught in a later section:

- run as a **non-root** user (Running containers);
- make the **root filesystem read-only** so an attacker cannot drop tools onto it (Running containers);
- **remove capabilities** and **filter syscalls** that the app never uses (Linux isolation);
- **limit memory, CPU and processes** so one container cannot starve the host (Linux isolation);
- give each workload **only the credentials, network paths and mounts** it needs (Running containers, Kubernetes sections).

For the same reason, put tenants and workloads of different sensitivity on **different hosts**: run the payment-card container on another node than the public web front end. A breakout then still ends on a host with nothing else valuable. The Hosts & operations section handles this. The wider habit of layering safeguards is in [DevSecOps]({{ site.baseurl }}{% link _sec/27-06-devsecops.md %}).

> **Key idea:** assume the isolation will sometimes fail. Stack independent layers (network, host, container, process) and give every piece the least privilege it needs, so one failure stays one failure.
