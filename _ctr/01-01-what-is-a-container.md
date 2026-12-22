---
title: "What is a container"
order: 1
level: container-basics
summary: "A container is an ordinary Linux process with a restricted view of the system, started from an image, on a kernel it shares with everything else."
topics: ["namespaces", "cgroups", "shared kernel", "VM vs container"]
takeaways:
  - "A container is a normal Linux process with namespaces (view), cgroups (budget), an image (files) and fewer rights."
  - "`uname -r` inside a container prints the host kernel, because every container shares it."
  - "VMs isolate with a hypervisor and their own kernel; containers expose the whole syscall interface, so hostile code gets VMs."
  - "Application containers run one main process and hold little else: no shell, no package manager, no SSH."
---

## A process in a box

A **container** is not a small computer. It is a normal Linux process (or a few) that the kernel treats differently in four ways:

| Piece | What it gives the process | Looks like |
|---|---|---|
| **Namespaces** | a private *view*: its own process tree, network stack, mounts, hostname, users | `ps` shows only your own processes; PID 1 is your app |
| **cgroups** | a private *budget*: limits on memory, CPU, process count, I/O | the process is killed or throttled past its limit |
| **Image** | a private *filesystem*: the app, its libraries and config, in read-only layers plus one thin writable layer | `/` is not the host's `/` |
| **Security filters** | fewer *rights*: dropped capabilities, a syscall filter (seccomp), AppArmor or SELinux labels | `date -s` fails even as root |

The first two are kernel features. The image is just files. The security filters are extra locks that the runtime adds on top. The Linux isolation section of this course takes each one apart. Here you only need the picture.

You can see it with any small image:

```
$ docker run --rm alpine:3.22 sh -c 'ps; cat /proc/self/cgroup; uname -r'
PID   USER     TIME  COMMAND
    1 root      0:00 sh -c ps; cat /proc/self/cgroup; uname -r
    7 root      0:00 ps
0::/
7.0.12-linuxkit
```

Inside, the shell is PID 1 and sees nothing else (PID namespace). `/proc/self/cgroup` shows the process sits in its own cgroup (a cgroup v2 path, shown as `0::/` because the container has its own cgroup namespace). `uname -r` prints the **kernel version**, and that one is not private: it is the host's kernel (here the Linux VM that Docker Desktop runs, because on macOS and Windows containers run inside a hidden Linux VM).

From the host, the same container is just another process:

```
$ docker run -d --name demo alpine:3.22 sleep 300
$ docker top demo          # host PID, host view
$ docker rm -f demo
```

If you already know the Linux side, [Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}) shows how to build and run them, and [Container internals]({{ site.baseurl }}{% link _perf/11-04-container-internals.md %}) shows the namespace and cgroup plumbing with `lsns`. [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) covers limits.

> **Note:** "container" has no single kernel object. There is no `container` syscall. Docker, Podman, containerd and Kubernetes all assemble the same pieces from the same kernel features, which is why they share the same weaknesses.

## Containers and VMs

A virtual machine fakes **hardware**: a hypervisor gives each guest its own virtual CPU, disk and network card, and each guest boots its own kernel. A container fakes only the **view of one operating system**: all containers call the same host kernel.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 274" role="img" aria-label="Two stacks side by side. Virtual machines: hardware at the bottom, a hypervisor above it, then three virtual machines each with its own guest operating system and its own application. Containers: hardware at the bottom, one shared host kernel above it, then three containers each with only an application and its libraries.">
    <text class="edge-label" x="174" y="14">virtual machines</text>
    <text class="edge-label" x="586" y="14">containers</text>
    <g class="node node--proc"><rect x="1" y="30" width="108" height="38" rx="8" /><text x="55" y="49">app A</text></g>
    <g class="node node--proc"><rect x="121" y="30" width="108" height="38" rx="8" /><text x="175" y="49">app B</text></g>
    <g class="node node--proc"><rect x="241" y="30" width="108" height="38" rx="8" /><text x="295" y="49">app C</text></g>
    <g class="node node--call"><rect x="1" y="74" width="108" height="38" rx="8" /><text x="55" y="93">guest OS</text></g>
    <g class="node node--call"><rect x="121" y="74" width="108" height="38" rx="8" /><text x="175" y="93">guest OS</text></g>
    <g class="node node--call"><rect x="241" y="74" width="108" height="38" rx="8" /><text x="295" y="93">guest OS</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="348" height="42" rx="8" /><text x="175" y="151">hypervisor</text></g>
    <g class="node node--muted"><rect x="1" y="184" width="348" height="42" rx="8" /><text x="175" y="205">hardware</text></g>

    <g class="node node--proc"><rect x="411" y="30" width="108" height="38" rx="8" /><text x="465" y="49">app A</text></g>
    <g class="node node--proc"><rect x="531" y="30" width="108" height="38" rx="8" /><text x="585" y="49">app B</text></g>
    <g class="node node--proc"><rect x="651" y="30" width="108" height="38" rx="8" /><text x="705" y="49">app C</text></g>
    <g class="node node--muted"><rect x="411" y="74" width="108" height="38" rx="8" /><text x="465" y="93">libs</text></g>
    <g class="node node--muted"><rect x="531" y="74" width="108" height="38" rx="8" /><text x="585" y="93">libs</text></g>
    <g class="node node--muted"><rect x="651" y="74" width="108" height="38" rx="8" /><text x="705" y="93">libs</text></g>
    <g class="node node--call"><rect x="411" y="130" width="348" height="42" rx="8" /><text x="585" y="151">one shared host kernel</text></g>
    <g class="node node--muted"><rect x="411" y="184" width="348" height="42" rx="8" /><text x="585" y="205">hardware</text></g>
    <text class="edge-label" x="174" y="252">3 kernels, hardware-level wall</text>
    <text class="edge-label" x="586" y="252">1 kernel, software wall</text>
  </svg>
  <figcaption>The amber layer is the kernel: a VM has one per guest, containers all share one</figcaption>
</figure>

| | Virtual machine | Container |
|---|---|---|
| Isolation boundary | hypervisor plus hardware virtualization | host kernel's namespaces, cgroups and filters |
| Kernel | its own, per guest | shared with the host and all other containers |
| Start time and size | seconds to minutes, gigabytes | milliseconds to seconds, megabytes |
| Other OS inside | any (Linux, Windows) | same OS family as the host; Linux containers need a Linux kernel |
| Attack surface towards the host | hypervisor and virtual devices (small, hardened, but real) | the whole syscall interface of the kernel (large) |

Read the last row twice. A bug in a **kernel feature** that a container can reach is a bug that can reach every other container and the host. A VM breakout needs a hypervisor bug on top of a guest kernel bug. This is why shared tenants and hostile code get VMs or VM-like sandboxes. See [Hypervisors]({{ site.baseurl }}{% link _modules/17-01-hypervisors.md %}) for how VMs work and [Sandboxes & VMs]({{ site.baseurl }}{% link _sec/06-06-sandboxes-and-vms.md %}) for how each one fails. The Runtimes & sandboxes section of this course covers gVisor, Kata Containers and Firecracker, which put a stronger wall around a container.

Containers and VMs are usually combined, not opposed: in the cloud your containers run inside VMs that the provider isolates from other customers.

## One app per container

Older "OS containers" (LXC, Solaris zones, FreeBSD jails) behave like a lightweight server with an init system and many services. The **application containers** this course is about run **one main process** each. An app is split into many small containers, each with a single job, started and replaced by automation.

That design has two security consequences:

- **More things to secure.** Dozens of containers replace one server. Anything done by hand does not scale.
- **Less inside each.** A good image holds the app and little else: no shell, no package manager, no SSH server. Less code means fewer vulnerabilities and fewer tools for an attacker.

> **Key idea:** a container is a process with a private view (namespaces), a budget (cgroups), its own files (the image) and some rights removed, all on the host's shared kernel. That shared kernel is both the efficiency and the main risk.
