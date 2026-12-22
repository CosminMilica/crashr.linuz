---
title: "VM controls & tools"
order: 3
level: cloud
summary: "How hypervisors limit guests, what you can observe from the host and from inside the VM, and how to spot contention you can't see."
topics: ["vCPU", "ballooning", "perf kvm stat", "pidstat"]
takeaways:
  - "VMs are limited by vCPU count and fixed memory, plus host cgroups on KVM and outside rate limits in public clouds."
  - "The hypervisor schedules vCPUs, not your threads, so it cannot see priorities inside guests."
  - "From a KVM host, vCPU threads are `CPU n/KVM` and `perf kvm stat live` shows exit reasons per VM."
  - "In the guest, watch steal, disk latency not `%util`, and provider counters like `ethtool -S` `*_allowance_exceeded`."
  - "When the guest cannot see the cause, infer it: a slow I/O that was neither large nor queued points to contention or a limit."
---

## Resource controls

The guest's configuration sets most limits. On KVM-style hosts each VM is also a group of host processes, so all the host's own controls apply on top: cgroups, CPU affinity, traffic shaping (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})).

| Resource | How it is limited |
|---|---|
| **CPU** | the number of **vCPUs** is the coarse limit. Finer: the hypervisor's scheduler (Xen's credit scheduler has weights and caps), or on KVM the host's cgroup controls (`cpu.max`, `cpu.weight`) and pinning vCPU threads to host CPUs |
| **CPU caches** | cache allocation (Intel CAT, AMD's equivalent) splits the last-level cache between guests through the `resctrl` filesystem (`/sys/fs/resctrl`). Protects from cache-hungry neighbors, but also caps your own cache |
| **memory** | a fixed size; the guest kernel pages and swaps inside it. **Ballooning** can take memory back at run time (below) |
| **disk capacity** | the size of the virtual disk |
| **disk and network I/O** | on KVM: host cgroups (`io.max`), libvirt/QEMU I/O throttling, `tc` qdiscs on the guest's tap interface. In public clouds, outside the guest: the network cards and storage service enforce per-instance and per-volume rates |

> **Note:** the hypervisor schedules vCPUs, not your threads. It can't see priorities inside guests, so a log rotation in one VM competes on equal terms with a database in another.

I/O work done for a guest (by dom0, or by a QEMU I/O thread) may not be charged to that guest's CPU allowance. On offload hardware like Nitro that work moves off the host CPUs entirely.

### Ballooning

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 130" role="img" aria-label="The hypervisor asks the balloon driver inside the guest to inflate. The balloon allocates guest memory, so the guest kernel reclaims page cache or swaps. The pages the balloon holds are handed back to the hypervisor for other guests.">
    <defs><marker id="vm-tools-balloon-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M170 50H278" marker-end="url(#vm-tools-balloon-head)" />
    <path class="edge" d="M460 50H568" marker-end="url(#vm-tools-balloon-head)" />
    <path class="edge" d="M640 72V100H90V74" marker-end="url(#vm-tools-balloon-head)" />
    <text class="edge-label" x="224" y="38">inflate</text>
    <text class="edge-label" x="514" y="38">allocates</text>
    <text class="edge-label" x="360" y="122">freed host pages go to other guests</text>
    <g class="node node--muted"><rect x="10" y="30" width="160" height="40" rx="8" /><text x="90" y="50">hypervisor</text></g>
    <g class="node node--proc"><rect x="280" y="30" width="180" height="40" rx="8" /><text x="370" y="50">balloon driver</text></g>
    <g class="node node--call"><rect x="570" y="30" width="140" height="40" rx="8" /><text x="640" y="50">guest memory</text></g>
  </svg>
  <figcaption>The guest feels memory pressure it didn't cause</figcaption>
</figure>

A **balloon driver** (`virtio_balloon` on KVM; VMware and Xen have their own) grabs memory inside the guest so the hypervisor can reuse it, and releases it later. The guest kernel reacts as to any shortage: it drops page cache, then swaps. If a guest's cache hit rate falls for no reason, check:

```
$ lsmod | grep balloon
virtio_balloon         28672  0
$ dmesg | grep -i balloon
```

## What each side can see

<figure class="flow flow--layers">
  <svg viewBox="0 0 760 200" role="img" aria-label="From the host you see physical devices and per-VM resource usage and VM exits, but not the processes inside the guest. From the guest you see your own processes and can trace your own kernel, and you see virtual devices, but not the physical devices or the neighbors.">
    <text class="edge-label" x="190" y="14">from the host</text>
    <text class="edge-label" x="570" y="14">from the guest</text>
    <g class="node node--muted"><rect x="10" y="30" width="360" height="44" rx="8" /><text x="190" y="52">guest processes: hidden</text></g>
    <g class="node node--ok"><rect x="10" y="84" width="360" height="44" rx="8" /><text x="190" y="106">per-VM CPU, I/O, exits</text></g>
    <g class="node node--ok"><rect x="10" y="138" width="360" height="44" rx="8" /><text x="190" y="160">physical CPUs, disks, NICs</text></g>
    <g class="node node--ok"><rect x="390" y="30" width="360" height="44" rx="8" /><text x="570" y="52">your processes</text></g>
    <g class="node node--ok"><rect x="390" y="84" width="360" height="44" rx="8" /><text x="570" y="106">your kernel: full tracing</text></g>
    <g class="node node--muted"><rect x="390" y="138" width="360" height="44" rx="8" /><text x="570" y="160">physical devices: hidden</text></g>
  </svg>
  <figcaption>Each side sees what the other can't; full answers need both</figcaption>
</figure>

| Where | Sees | Doesn't see |
|---|---|---|
| host (KVM) or dom0 (Xen) | all physical resources with normal tools, usage per guest, exits | which guest process does what, unless you log in to the guest; I/O that goes straight to hardware (passthrough, SR-IOV) |
| host with offload hardware (Nitro) | even less: device I/O bypasses the host CPU | |
| guest | its vCPUs, virtual devices, processes; perf, Ftrace and BPF all work, since it has its own kernel | physical utilization, other tenants |

## From the host

On KVM each guest is a `qemu-system-*` process. `top` shows its total CPU, `pidstat -t` splits it by thread, and the vCPU threads are named `CPU n/KVM`:

```
# pidstat -t -p 41872 1 1
10:12:05  UID   TGID    TID   %usr %system  %guest  %wait   %CPU  CPU  Command
10:12:05  107  41872      -   6.00    9.00  152.00   0.00 167.00    3  qemu-system-x86
10:12:05  107      -  41872   1.00    2.00    0.00   0.00   3.00    3  |__qemu-system-x86
10:12:05  107      -  41890   2.00    4.00   78.00   0.00  84.00   12  |__CPU 0/KVM
10:12:05  107      -  41891   3.00    3.00   74.00   0.00  80.00   17  |__CPU 1/KVM
[...]
```

`%guest` is time spent running guest code. To match a QEMU process to a VM name, read its `-name` argument with `ps -wwfp PID`, or use `virsh list` and `virt-top` if libvirt manages the VMs. On Xen, `xentop` shows per-domain CPU, memory, network and virtual disk counts.

**Exit statistics** tell you what a guest is doing without logging in:

```
# perf kvm stat live
Analyze events for all VMs, all VCPUs:

             VM-EXIT    Samples  Samples%     Time%    Min Time    Max Time         Avg time
                 HLT       2104    38.12%    99.58%      1.10us  49871.32us   2311.48us ( +-  4.02% )
           MSR_WRITE       1890    34.25%     0.11%      0.41us     18.22us      2.92us ( +-  1.75% )
  EXTERNAL_INTERRUPT        802    14.53%     0.05%      0.38us     11.04us      3.10us ( +-  3.40% )
       EPT_MISCONFIG        511     9.26%     0.24%      4.80us    210.66us     23.33us ( +-  6.12% )
   PENDING_INTERRUPT        212     3.84%     0.00%      0.52us      9.87us      1.03us ( +-  5.77% )
```

| Pattern | Reading |
|---|---|
| few exits, mostly `HLT` with long times | the guest is mostly idle |
| many interrupt and I/O exits (`EPT_MISCONFIG` is how KVM traps emulated device access) | the guest is doing I/O through virtual disks and NICs |
| many exits per second per vCPU, few of them `HLT` | virtualization overhead is eating CPU: look at the I/O path and timers |

For more detail, the `kvm:kvm_exit` and `kvm:kvm_entry` tracepoints give each exit's reason and, paired, its duration:

```
# bpftrace -e 't:kvm:kvm_exit { @reason[args.exit_reason] = count(); }'
```

Exit reasons are numbers here; `perf kvm stat` names them for you.

## From the guest

Normal tools work, but they describe virtual resources:

| Check | Why |
|---|---|
| `mpstat -P ALL 1`: `%steal` | CPU time taken by the hypervisor or neighbors (see [VM overhead]({{ site.baseurl }}{% link _perf/11-02-vm-overhead.md %})) |
| `vmstat 1`: `st` | the same, system-wide |
| disk **latency** (`iostat -x` `r_await`/`w_await`, `biolatency`, `biosnoop`) | `%util` of a virtual or network volume tells you little; latency shows how the real device, limits and neighbors are treating you |
| `perf stat` | hardware counters (PMCs) may be missing or partial, depending on hypervisor and instance size |
| provider limit counters | rate limits enforced outside the guest are invisible to normal tools; on EC2 the ENA driver counts packets held back by them |

```
$ ethtool -S ens5 | grep allowance
     bw_in_allowance_exceeded: 0
     bw_out_allowance_exceeded: 18234
     pps_allowance_exceeded: 0
     conntrack_allowance_exceeded: 0
     linklocal_allowance_exceeded: 0
```

A rising counter means the instance hit its network bandwidth or packet-rate allowance: traffic was queued or dropped by the platform, not by your kernel.

## Strategy

| Role | What to do |
|---|---|
| **host operator** | the USE method on physical resources; check which guests sit at their limits all the time (they should upgrade); log in to the guest for anything deeper |
| **guest** | the USE method on virtual resources, plus the provider's published limits for the instance type and volumes |

When the guest can't see the cause, **infer** it from latency. Log disk I/O with `biosnoop` and look at each slow I/O:

1. Was it **large**? Large I/O takes longer.
2. Did it **queue behind** other I/O, such as a write flush?
3. Neither? Then it is likely contention on the physical device or the network, or a limit you hit.

The same works for CPU: run queue latency that rises while your own load is flat, with steal time, points at the host.

> **Key idea:** limit VMs by vCPUs and fixed memory, plus host cgroups on KVM and external rate limits in public clouds. The host sees physical use and VM exits but not guest processes; the guest sees its own kernel in full but not the hardware, so it infers contention from steal time, latency and the provider's limit counters.
