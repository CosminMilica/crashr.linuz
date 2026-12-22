---
title: "VM overhead"
order: 2
level: cloud
summary: "How hardware virtualization works and where it costs you: VM exits, two-step memory translation, the I/O path, and steal time."
topics: ["KVM", "Nitro", "VM exit", "steal time"]
takeaways:
  - "CPU-bound code in a VM runs near native speed; the cost comes from VM exits when the guest needs the hypervisor."
  - "Two-level address translation (EPT or NPT) makes a TLB miss up to 24 memory reads instead of 4; huge pages help VMs more."
  - "A VM needs more memory than a container: a guest kernel, a QEMU process, and double caching of file data."
  - "I/O is the old overhead; virtio, SR-IOV, passthrough and Nitro offload cards cut the steps between guest and device."
  - "Steal time (`st` in `vmstat`, `%steal` in `mpstat`) means your vCPU wanted to run but the hypervisor ran something else."
---

## Two ways to run a hypervisor

A hardware VM runs a whole operating system with its own kernel. What a hypervisor is, and how KVM and QEMU split the work, is in [Hypervisors]({{ site.baseurl }}{% link _modules/17-01-hypervisors.md %}). The old "type 1 / type 2" labels blur in practice; two layouts are more useful:

| Layout | How it works | Example |
|---|---|---|
| **hypervisor on bare metal** | the hypervisor owns the CPUs and schedules guest vCPUs itself; a privileged guest (dom0) manages the others and often serves their I/O | Xen, VMware ESXi, Hyper-V |
| **hypervisor in the host kernel** | a normal kernel with a hypervisor module; each VM is a host process whose vCPUs are threads the host scheduler runs | KVM with QEMU |

| Implementation | Where you meet it today |
|---|---|
| **KVM** + QEMU | most private clouds and Linux hosts; Google Cloud |
| **Nitro** | all current EC2 instance types: a KVM-based hypervisor with dedicated cards for network, storage and management, and no QEMU |
| **Hyper-V** | Microsoft Azure (customized) |
| **Xen** | older EC2 generations, some hosting providers |
| **VMware ESXi** | enterprise data centers |

> **Note:** the book (2020) still presents Xen as a main EC2 hypervisor. Every EC2 instance type launched in recent years runs on Nitro; Xen remains only on previous-generation types.

## How it got fast

| Step | What changed |
|---|---|
| **binary translation** | the hypervisor rewrote the guest kernel's privileged instructions on the fly. Unmodified guests worked, at a high CPU cost |
| **paravirtualization** | the guest knows it is virtual and calls the hypervisor directly (**hypercalls**) instead of executing instructions that must be emulated. Paravirtual drivers (virtio, Xen PV) batch I/O |
| **hardware-assisted** | Intel VT-x, AMD-V and the Arm equivalents run guest code natively and **trap** privileged operations to the hypervisor |
| **device hardware support** | SR-IOV network cards and NVMe devices let the guest talk to hardware directly; Nitro moves almost all I/O work onto dedicated cards |

Modern VMs combine the last three: hardware-assisted CPU, paravirtual or direct devices.

## CPU: VM exits

Guest code runs directly on the CPU, so a CPU-bound program runs at nearly bare-metal speed. The cost comes when the guest does something the hypervisor must handle: the vCPU stops and control passes to the hypervisor. This is a **VM exit** (guest exit).

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 190" role="img" aria-label="The guest runs on the CPU until it hits a privileged operation, which causes a VM exit to KVM in the host kernel. KVM handles most exits itself and re-enters the guest quickly. Exits it cannot handle go up to the QEMU process in user space, which is slower, and then back through KVM.">
    <defs><marker id="vm-overhead-exit-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M230 32H438" marker-end="url(#vm-overhead-exit-head)" />
    <path class="edge" d="M438 50H232" marker-end="url(#vm-overhead-exit-head)" />
    <path class="edge" d="M540 62V128" marker-end="url(#vm-overhead-exit-head)" />
    <path class="edge" d="M620 128V62" marker-end="url(#vm-overhead-exit-head)" />
    <text class="edge-label" x="334" y="22">VM exit</text>
    <text class="edge-label" x="334" y="72">re-enter: fast path</text>
    <text class="edge-label" x="478" y="100">slow path</text>
    <text class="edge-label" x="660" y="100">done</text>
    <g class="node node--ok"><rect x="10" y="20" width="220" height="42" rx="8" /><text x="120" y="41">guest code runs</text></g>
    <g class="node node--call"><rect x="440" y="20" width="270" height="42" rx="8" /><text x="575" y="41">KVM in host kernel</text></g>
    <g class="node node--muted"><rect x="440" y="130" width="270" height="42" rx="8" /><text x="575" y="151">QEMU in user space</text></g>
  </svg>
  <figcaption>Overhead = how many exits, times how long each one takes to handle</figcaption>
</figure>

| Common exit | Usually means |
|---|---|
| `HLT` | the vCPU went idle: long but harmless |
| `MSR_WRITE` | timer programming and similar |
| `EXTERNAL_INTERRUPT`, `PENDING_INTERRUPT` | interrupts being delivered |
| `IO_INSTRUCTION`, `EPT_MISCONFIG` | emulated device I/O, often handled by QEMU |
| `EPT_VIOLATION` | guest touched memory not yet mapped by the hypervisor |

Exit handlers are kept short, but a guest that exits tens of thousands of times a second per vCPU pays for it. Virtualized interrupt controllers and timers add a little CPU and memory overhead too. How to count exits from the host is in [VM controls & tools]({{ site.baseurl }}{% link _perf/11-03-vm-controls-and-tools.md %}).

## Memory mapping

In a VM, an address is translated twice: once by the guest kernel, once by the hypervisor.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 150" role="img" aria-label="A guest virtual address is translated by the guest page tables to a guest physical address, then by the hypervisor's extended or nested page tables to a host physical address. The TLB caches the combined result from guest virtual straight to host physical.">
    <defs><marker id="vm-overhead-mmu-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 50H273" marker-end="url(#vm-overhead-mmu-head)" />
    <path class="edge" d="M445 50H548" marker-end="url(#vm-overhead-mmu-head)" />
    <path class="edge" d="M85 72V110H635V74" marker-end="url(#vm-overhead-mmu-head)" />
    <text class="edge-label" x="222" y="18">guest page tables</text>
    <text class="edge-label" x="497" y="18">EPT / NPT</text>
    <text class="edge-label" x="360" y="135">TLB hit: one cached step</text>
    <g class="node node--proc"><rect x="0" y="30" width="170" height="40" rx="8" /><text x="85" y="50">guest virtual</text></g>
    <g class="node node--proc"><rect x="275" y="30" width="170" height="40" rx="8" /><text x="360" y="50">guest physical</text></g>
    <g class="node node--ok"><rect x="550" y="30" width="170" height="40" rx="8" /><text x="635" y="50">host physical</text></g>
  </svg>
  <figcaption>A TLB hit costs nothing extra; a TLB miss walks two sets of page tables</figcaption>
</figure>

- The MMU does both steps in hardware: **EPT** (Intel) or **NPT** (AMD). Before that, hypervisors kept **shadow page tables** (guest virtual to host physical) and had to trap every guest page table change.
- A TLB hit runs at native speed. A TLB miss is the cost: with 4-level tables in both, one miss can take up to 24 memory reads instead of 4.
- Huge pages in the guest and on the host cut TLB misses, and help VMs more than bare metal.

## Memory size

A VM uses more memory than the same app in a container:

- each guest runs its own kernel;
- on KVM-style hosts, each VM has a QEMU process with its own memory;
- **double caching**: the guest caches file data in its page cache, and the host may cache the same disk blocks again.

## I/O

I/O used to be the largest overhead: every device access was trapped and emulated, and at millions of packets per second a few microseconds each adds up. The fewer steps between the guest driver and the device, the better:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 220" role="img" aria-label="Three I/O paths. Emulated: guest, then the QEMU process, then the host kernel, then the device. Virtio with vhost: guest, then vhost in the host kernel, then the device, skipping QEMU. SR-IOV or Nitro: the guest talks to the device directly.">
    <defs><marker id="vm-overhead-io-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="6" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="78" width="760" height="62" rx="10" />
    <rect class="band" x="0" y="150" width="760" height="62" rx="10" />
    <text class="band-label" x="14" y="37">emulated</text>
    <text class="band-label" x="14" y="109">virtio + vhost</text>
    <text class="band-label" x="14" y="181">SR-IOV, Nitro</text>
    <path class="edge" d="M280 37H318" marker-end="url(#vm-overhead-io-head)" />
    <path class="edge" d="M440 37H478" marker-end="url(#vm-overhead-io-head)" />
    <path class="edge" d="M620 37H638" marker-end="url(#vm-overhead-io-head)" />
    <path class="edge" d="M280 109H478" marker-end="url(#vm-overhead-io-head)" />
    <path class="edge" d="M620 109H638" marker-end="url(#vm-overhead-io-head)" />
    <path class="edge" d="M280 181H638" marker-end="url(#vm-overhead-io-head)" />
    <g class="node node--proc"><rect x="160" y="19" width="120" height="36" rx="8" /><text x="220" y="37">guest</text></g>
    <g class="node node--muted"><rect x="320" y="19" width="120" height="36" rx="8" /><text x="380" y="37">QEMU</text></g>
    <g class="node node--call"><rect x="480" y="19" width="140" height="36" rx="8" /><text x="550" y="37">host kernel</text></g>
    <g class="node node--muted"><rect x="640" y="19" width="110" height="36" rx="8" /><text x="695" y="37">device</text></g>
    <g class="node node--proc"><rect x="160" y="91" width="120" height="36" rx="8" /><text x="220" y="109">guest</text></g>
    <g class="node node--call"><rect x="480" y="91" width="140" height="36" rx="8" /><text x="550" y="109">vhost</text></g>
    <g class="node node--muted"><rect x="640" y="91" width="110" height="36" rx="8" /><text x="695" y="109">device</text></g>
    <g class="node node--proc"><rect x="160" y="163" width="120" height="36" rx="8" /><text x="220" y="181">guest</text></g>
    <g class="node node--ok"><rect x="640" y="163" width="110" height="36" rx="8" /><text x="695" y="181">device</text></g>
  </svg>
  <figcaption>Each step removed is less CPU and latency per I/O</figcaption>
</figure>

| Technique | How it helps | Catch |
|---|---|---|
| **paravirtual drivers** (virtio-net, virtio-blk) | the guest batches requests through shared-memory rings and raises fewer interrupts; `vhost` moves the backend into the host kernel | needs guest drivers (every Linux has them) |
| **PCI passthrough** | a whole device belongs to one guest, through the IOMMU (Intel VT-d, AMD-Vi; VFIO on Linux) | the device can't be shared; live migration gets hard |
| **SR-IOV** | one physical card shows up as many virtual functions, one per guest | needs card and driver support (`ena`, `ixgbevf`, `nvme`...) |
| **offload cards** (Nitro) | network, EBS and instance storage are handled by dedicated hardware, so the host CPU does almost no I/O work | EBS volumes and local disks appear in the guest as NVMe devices |

## Neighbors and steal time

Even with no virtualization overhead, other tenants share the hardware:

- **CPU caches and memory bandwidth**: another guest on the same socket can evict your cache lines;
- **interrupts**: I/O for other tenants can briefly interrupt your vCPU, depending on the setup;
- **CPU time**: if the host is overcommitted, your vCPU may be ready but not running.

That last one is visible from inside the guest as **steal time**: the share of time your vCPU wanted to run but the hypervisor ran something else (another guest, or its own work).

```
$ vmstat 1 4
procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 2  0      0 812044  60212 2104388    0    0     0     4 1210  480 91  2  0  0  7  0
 2  0      0 811920  60212 2104392    0    0     0     0 1188  466 64  1  0  0 35  0
 2  0      0 811920  60212 2104392    0    0     0     0 1176  471 38  1  0  0 61  0
```

Here two busy threads lose more and more CPU to `st`. Causes:

| Cause | Fix |
|---|---|
| an oversubscribed host (common with cheap or shared-core types) | move to another instance or a dedicated type |
| a burstable instance (`t` family) out of CPU credits | a non-burstable type, or unlimited mode |
| hypervisor work on your behalf, such as I/O processing | usually small on modern hardware |

On instance types with dedicated cores and modern hardware, steal should stay near zero.

> **Key idea:** a modern VM runs CPU-bound code at nearly native speed. The overhead hides in VM exits, TLB misses that walk two page tables, extra memory for guest kernels, and the I/O path; hardware support (EPT, SR-IOV, Nitro) has removed most of it. What remains is sharing, and steal time is the one sign of it you can see from inside.
