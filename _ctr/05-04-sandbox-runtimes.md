---
title: "gVisor, Kata, Firecracker"
order: 4
level: runtimes
summary: "How the three well-known sandbox runtimes work: gVisor's user-space kernel, Kata's VM per Pod, Firecracker's minimal VMM, and where confidential containers fit."
topics: ["gVisor", "Kata Containers", "Firecracker", "microVM"]
takeaways:
  - "All three plug in as OCI runtimes, so the image does not change."
  - "gVisor (`runsc`) is a Go kernel in user space: Sentry, Gofer and netstack, with the Sentry itself under seccomp."
  - "gVisor needs no hardware virtualisation but makes system calls slower and lacks some Linux features."
  - "Kata runs each Pod in a lightweight VM with its own guest kernel; it needs KVM and the Pod is the unit of isolation."
  - "Firecracker is a minimal Rust VMM with a jailer and few devices, no GPU; Confidential Containers add encrypted VM memory."
---

All three plug in as OCI runtimes, so the image does not change. The rest of the stack stays as in the runtime module: containerd or CRI-O starts a shim, and the shim starts the sandbox instead of runc. For the performance side (boot time, memory, I/O) see [MicroVMs]({{ site.baseurl }}{% link _perf/11-07-microvms.md %}); this module is about the security design.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 310" role="img" aria-label="Left, gVisor: the application makes system calls that go to the Sentry, a kernel written in Go running in user space. The Sentry reads files through the Gofer process and makes only a small, seccomp-limited set of calls to the host kernel. Right, Kata Containers: the application makes system calls to a guest kernel with the kata-agent inside a virtual machine. The guest talks over virtio to a VMM such as QEMU or Firecracker, which makes a limited set of calls to the host kernel and KVM.">
    <defs><marker id="sr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="185" y="14">gVisor</text>
    <text class="edge-label" x="575" y="14">Kata Containers</text>
    <path class="edge" d="M185 70V100" marker-end="url(#sr-head)" />
    <path class="edge" d="M110 140V250" marker-end="url(#sr-head)" />
    <path class="edge" d="M255 140V170" marker-end="url(#sr-head)" />
    <path class="edge" d="M255 210V250" marker-end="url(#sr-head)" />
    <path class="edge" d="M575 70V100" marker-end="url(#sr-head)" />
    <path class="edge" d="M575 140V170" marker-end="url(#sr-head)" />
    <path class="edge" d="M575 210V250" marker-end="url(#sr-head)" />
    <text class="edge-label" x="225" y="90">syscall</text>
    <text class="edge-label" x="62" y="200">few calls</text>
    <text class="edge-label" x="290" y="160">files</text>
    <text class="edge-label" x="615" y="90">syscall</text>
    <text class="edge-label" x="615" y="160">virtio</text>
    <text class="edge-label" x="630" y="236">few calls</text>
    <g class="node node--proc"><rect x="60" y="30" width="250" height="40" rx="8" /><text x="185" y="50">app</text></g>
    <g class="node node--ok"><rect x="60" y="100" width="250" height="40" rx="8" /><text x="185" y="120">Sentry: kernel in Go</text></g>
    <g class="node node--ok"><rect x="200" y="170" width="110" height="40" rx="8" /><text x="255" y="190">Gofer</text></g>
    <g class="node node--call"><rect x="60" y="250" width="250" height="40" rx="8" /><text x="185" y="270">host kernel</text></g>
    <g class="node node--proc"><rect x="450" y="30" width="250" height="40" rx="8" /><text x="575" y="50">app</text></g>
    <g class="node node--ok"><rect x="450" y="100" width="250" height="40" rx="8" /><text x="575" y="120">guest kernel + agent</text></g>
    <g class="node node--ok"><rect x="450" y="170" width="250" height="40" rx="8" /><text x="575" y="190">VMM (QEMU, Firecracker)</text></g>
    <g class="node node--call"><rect x="450" y="250" width="250" height="40" rx="8" /><text x="575" y="270">host kernel + KVM</text></g>
  </svg>
  <figcaption>gVisor puts a kernel written in Go in the way; Kata puts a whole VM in the way</figcaption>
</figure>

## gVisor

gVisor (from Google) is an application kernel written in Go. Its OCI runtime is **runsc**. The application thinks it makes Linux system calls, but they never reach the host kernel directly:

| Part | Job |
|---|---|
| **Sentry** | the user-space kernel: implements most Linux system calls, memory, signals, `/proc`, itself |
| **Gofer** | a separate process that opens files for the Sentry, so a compromised Sentry cannot open host files by itself |
| **netstack** | its own TCP/IP stack, so network bugs in the host kernel are out of reach (host networking is an option, at the cost of isolation) |
| **platform** | how it catches system calls: **systrap** (the default in current releases), **KVM**, or the older ptrace mode |
| **seccomp** | the Sentry itself runs under a tight filter, so even an exploited Sentry reaches only a small slice of host system calls |

The result: an exploit has to beat the Sentry first, then the filter on the Sentry, then the host kernel. The application sees a smaller `/proc` and `/dev`, and `dmesg` prints gVisor's own boot text. You can see it on a host with runsc installed:

```
# /etc/docker/daemon.json
{ "runtimes": { "runsc": { "path": "/usr/local/bin/runsc" } } }

docker run --rm --runtime=runsc alpine dmesg
docker run --rm --runtime=runsc alpine ls /proc/1
```

**Cost:** every system call is slower, so syscall- and I/O-heavy programs suffer most; programs that mostly compute barely notice. Not every Linux feature is implemented, so some software fails with an unsupported call or `ioctl`. It runs without hardware virtualisation, which makes it easy to use inside cloud VMs. Google Kubernetes Engine's "GKE Sandbox" uses it.

## Kata Containers

Kata runs each **Pod** (or each container, with Docker) inside a lightweight VM with its own guest kernel. It started as Intel Clear Containers merged with Hyper's runV.

| Part | Job |
|---|---|
| shim (`containerd-shim-kata-v2`) | the OCI/containerd side on the host, also starts the VMM |
| VMM | QEMU, Cloud Hypervisor, Firecracker or Dragonball, chosen by configuration |
| guest kernel and image | a small kernel and root filesystem, started in tens to hundreds of milliseconds |
| **kata-agent** | runs inside the VM, receives commands over a vsock and starts your containers there |

Containers of one Pod share a VM, as containers of one Pod share a network namespace: the **Pod** is the unit of isolation. The OCI image still works, because the host hands the image's filesystem to the guest through virtio (a shared filesystem or a block device). It runs anywhere KVM is available, which means bare metal or nested virtualisation.

## Firecracker

Firecracker (from AWS) is a VMM, not a container runtime: a small Rust program that uses KVM to run a microVM with a minimal device set and no BIOS or PCI emulation: a network device, a block device, a vsock, a serial console. Less device code means less host attack surface. A **jailer** runs first and drops the VMM into its own namespaces, cgroups, chroot and seccomp filter, so a guest that escapes into the VMM still lands in a small box.

AWS Lambda and AWS Fargate run customer code in Firecracker microVMs. On Kubernetes you meet Firecracker mostly as a Kata VMM or through other projects built on it. By design it has no device passthrough, so no GPU in the guest.

## Compare

| | gVisor | Kata Containers | Firecracker |
|---|---|---|---|
| Is a | user-space kernel (OCI runtime) | OCI runtime that starts VMs | VMM (needs a wrapper to be a runtime) |
| Own guest kernel | no | yes | yes |
| Needs KVM | no (optional platform) | yes | yes |
| Main weakness | syscall overhead, missing features | memory per Pod, device limits | few devices, Linux guests only |
| Main strength | no virtualisation needed; small host-call set | strong isolation, full Linux compatibility | tiny, fast, built for multitenancy |

## Confidential containers

Hardware features such as AMD SEV-SNP and Intel TDX encrypt a VM's memory so that even the host cannot read it. The Confidential Containers project combines this with Kata: the Pod runs in a VM on such hardware and the host is no longer trusted with its data. The protection is for the workload against the infrastructure operator, so it answers a different question than the sandboxes above. The mechanics are in [Rings and enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %}).

> **Note:** Rust-based VMM building blocks (the rust-vmm crates) are behind several of these projects. Memory-safe code removes bug classes, not all bugs: a sandbox still needs updates.

> **Key idea:** gVisor replaces the kernel the app talks to with one written in Go, Kata and Firecracker give it a real kernel of its own inside a VM, and in each case the host sees a much smaller interface.
