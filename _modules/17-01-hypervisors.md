---
title: "Hypervisors"
order: 1
level: virtualization
summary: "Whole machines in software: type 1 and type 2 hypervisors, KVM and QEMU, virtual hardware, and what VMs cost you."
topics: ["hypervisor", "KVM", "QEMU", "virtio"]
takeaways:
  - "A VM is a whole computer in software with its own kernel; containers share the host kernel, and runtimes isolate one program."
  - "Type 2 hypervisors are applications (VirtualBox); type 1 run on bare metal (Xen, ESXi), and every cloud server is a VM on one."
  - "On Linux the usual stack is KVM (a kernel module, `/dev/kvm`) plus a QEMU process per VM, managed with libvirt (`virsh`)."
  - "Paravirtual drivers (virtio) beat pretending to be real hardware, and VT-x or AMD-V let guests run on the real CPU."
  - "Each VM boots and patches a full OS, so many get slow and costly; `systemd-detect-virt` tells if you are inside one."
---

## What "virtual" means

In computing, **virtual** means a layer that makes a shared, complicated resource look like a simple one you have all to yourself. You have already met one: virtual memory gives every process what looks like its own private memory.

The goal is always the same: **isolated environments**, so several systems can run on one machine without getting in each other's way. This section covers three kinds:

| Kind | What is virtual | Examples |
|---|---|---|
| **Virtual machine** | the whole machine, so it runs its own kernel | KVM, VirtualBox, cloud instances |
| **Container** | the user-space environment; the kernel is shared | Docker, Podman, LXC |
| **Runtime environment** | one program's language and packages | Python venv, the JVM |

This module is about the first: a **system virtual machine** (VM), a complete computer (CPU, memory, disks, network cards) built in software, running a complete operating system, kernel included.

## Hypervisors

The program that runs VMs is the **hypervisor**, also called the **virtual machine monitor** (VMM). It manages VMs the way a kernel manages processes.

| Term | Meaning |
|---|---|
| **guest** | a VM together with the operating system inside it |
| **host** | whatever runs the hypervisor |
| **type 2** (hosted) | the hypervisor is an application on a normal OS. VirtualBox on your laptop |
| **type 1** (bare metal) | the hypervisor is the lowest layer, a small kernel built only to run VMs. Xen, VMware ESXi, Hyper-V |

<figure class="flow flow--layers">
  <svg viewBox="0 0 760 280" role="img" aria-label="Two stacks side by side. Type 2: hardware, then a host Linux kernel, then in user space a hypervisor application such as VirtualBox or QEMU next to your normal apps, and on top of the hypervisor a guest kernel with guest apps. Type 1: hardware, then the hypervisor directly, then two guests, each with its own kernel and apps.">
    <text class="edge-label" x="190" y="14">Type 2: hosted</text>
    <text class="edge-label" x="570" y="14">Type 1: bare metal</text>
    <g class="node node--proc"><rect x="10" y="30" width="175" height="40" rx="8" /><text x="97" y="50">guest apps</text></g>
    <g class="node node--call"><rect x="10" y="80" width="175" height="40" rx="8" /><text x="97" y="100">guest kernel</text></g>
    <g class="node node--ok"><rect x="10" y="130" width="175" height="40" rx="8" /><text x="97" y="150">VirtualBox/QEMU</text></g>
    <g class="node node--proc"><rect x="195" y="130" width="175" height="40" rx="8" /><text x="282" y="150">your apps</text></g>
    <g class="node node--call"><rect x="10" y="180" width="360" height="40" rx="8" /><text x="190" y="200">host kernel (Linux)</text></g>
    <g class="node node--muted"><rect x="10" y="230" width="360" height="40" rx="8" /><text x="190" y="250">hardware</text></g>
    <g class="node node--proc"><rect x="390" y="80" width="175" height="40" rx="8" /><text x="477" y="100">guest apps</text></g>
    <g class="node node--proc"><rect x="575" y="80" width="175" height="40" rx="8" /><text x="662" y="100">guest apps</text></g>
    <g class="node node--call"><rect x="390" y="130" width="175" height="40" rx="8" /><text x="477" y="150">guest kernel</text></g>
    <g class="node node--call"><rect x="575" y="130" width="175" height="40" rx="8" /><text x="662" y="150">guest kernel</text></g>
    <g class="node node--ok"><rect x="390" y="180" width="360" height="40" rx="8" /><text x="570" y="200">hypervisor (Xen, ESXi)</text></g>
    <g class="node node--muted"><rect x="390" y="230" width="360" height="40" rx="8" /><text x="570" y="250">hardware</text></g>
  </svg>
  <figcaption>Every guest brings its own kernel; only the hypervisor's position changes</figcaption>
</figure>

You may never install a type 1 hypervisor yourself, but you use them all the time: every cloud server is a VM on one. Starting an instance at a cloud provider means creating a VM.

### KVM and QEMU

On Linux the usual stack is **KVM + QEMU**:

| Part | Role |
|---|---|
| **KVM** | a kernel module that turns the Linux kernel itself into a hypervisor. It exposes `/dev/kvm` |
| **QEMU** | a normal process per VM that emulates the devices (disks, network, display) and asks KVM to run the guest's code on the real CPU |
| **libvirt** | management layer on top: `virsh` on the command line, `virt-manager` as a GUI |

KVM blurs the type 1 / type 2 line: Linux itself becomes the hypervisor, so it is usually counted as type 1, yet the host is still an ordinary Linux system. Most big clouds run on KVM today (AWS moved from Xen to its KVM-based Nitro system).

```
$ virsh list --all
 Id   Name     State
-------------------------
 1    debian   running
 -    fedora   shut off
```

> **Note:** an **emulator** builds the whole machine in software, CPU included. It is much slower, but it can run a different architecture, for example QEMU running an ARM system on an x86 PC, or emulators for old game consoles. With KVM, guest code runs directly on your real CPU.

## Virtual hardware

The simplest way to give a guest a disk is to keep a big file on the host (an **image**, often in `qcow2` or raw format) and pretend it is a real disk controller. Pretending to be real hardware works, but it is slow.

So most VMs use **paravirtualization**: the guest knows it is virtual and uses special drivers that talk straight to the hypervisor. Disks and network cards get this treatment first:

| Where | Disk shows up as | Network driver |
|---|---|---|
| KVM guest | `/dev/vda` (virtio-blk) | virtio-net |
| older Xen cloud instance | `/dev/xvda` | Xen netfront |
| current AWS instance (Nitro) | `/dev/nvme0n1` | ENA |

Desktop hypervisors add guest tools (VirtualBox Guest Additions, `spice-vdagent`) for comfort: a shared clipboard, a mouse that moves freely between the VM window and the host.

Whatever the trick, the guest kernel still sees ordinary devices. A virtual disk is a block device, so you partition it and make filesystems with the usual tools (see [Partition tables]({{ site.baseurl }}{% link _modules/04-01-partitions.md %})).

## The CPU and kernel mode

A CPU has a privileged **kernel mode** and a restricted **user mode** (see [Levels and layers]({{ site.baseurl }}{% link _modules/01-01-levels-and-layers.md %})). A guest kernel expects kernel mode, but it must not really control the host's CPU.

| Era | How hypervisors solved it |
|---|---|
| early x86 VMs | ran the guest in user mode; the hypervisor caught ("trapped") each privileged instruction and emulated it. Most instructions aren't privileged, so it was fast enough |
| today | the CPU helps: **Intel VT-x** and **AMD-V** (ARM has its own extensions). KVM requires them |

Check your machine:

```
$ grep -cE 'vmx|svm' /proc/cpuinfo
8
$ ls -l /dev/kvm
crw-rw----+ 1 root kvm 10, 232 Dec 21 09:12 /dev/kvm
```

`0` means no hardware support, or it is turned off in the firmware settings. To find out whether you are **inside** a VM, run `systemd-detect-virt` (it prints `kvm`, `oracle`, `none` and so on).

## Why use VMs

| Use | Why a VM helps |
|---|---|
| **testing and trials** | test software on a clean machine, or try a new distribution, then throw it away. No new hardware needed |
| **compatibility** | run a program that needs a different operating system |
| **servers and cloud** | the fastest way to get an internet server is to rent a VM. Managed databases and the like are software on VMs too |

## What VMs cost you

Creating a VM takes a few clicks or one API call, but running many of them hurts:

| Drawback | Why |
|---|---|
| slow setup | installing and configuring the system and the app takes time, even with tools like Ansible |
| slow start | every VM boots a full Linux system |
| a full OS to maintain | updates and security fixes for each VM, with its own systemd, sshd and libraries |
| dependency clashes | your app's libraries may conflict with the system's, and an OS upgrade can break them |
| cost | one service per VM is clean but expensive, especially when the cloud bills per instance |

None of this is new: real servers have the same problems. They just multiply as you add services. That is when containers, the next module, start to pay off.

> **Key idea:** a VM is a whole computer in software with its own kernel, run by a hypervisor. On Linux that is usually KVM plus QEMU, helped by the CPU's VT-x or AMD-V and by paravirtual virtio devices.
