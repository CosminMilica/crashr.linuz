---
title: "Interfaces & arrays"
order: 6
level: disks
summary: "The links disks use (SATA, SAS, NVMe, Fibre Channel) and the ways storage reaches a server: plain disks, RAID, storage arrays and network storage."
topics: ["NVMe", "SAS", "RAID", "NAS"]
takeaways:
  - "SATA has one 32-command queue; NVMe has up to 64K queues of 64K commands, one per CPU, with no shared lock."
  - "`lsblk -d -o NAME,TRAN,ROTA,SIZE` shows which interface each disk uses."
  - "Hardware RAID shows the OS only the virtual disk; JBOD and software RAID show every member disk."
  - "A small RAID-5 write is read-modify-write: read old data and parity, compute, write both, four I/O for one write."
  - "Rebuilds, patrol reads and consistency checks compete with your workload for the disks."
---

## Interfaces

The interface is the protocol and link between the drive and the system. Speeds keep rising, so check what your hardware actually runs.

| Interface | Link speed | Queues | Where you find it |
|---|---|---|---|
| **SATA** | 6 Gbit/s (about 600 MB/s usable) | 1 queue of 32 commands (NCQ) | desktops, laptops, cheap bulk HDDs, boot drives |
| **SAS** | 12 Gbit/s (SAS-3), 22.5 Gbit/s (SAS-4) per lane; lanes can be combined | one queue, typically up to a few hundred commands | enterprise HDDs and SSDs. Dual-ported for redundant paths, can also host SATA drives |
| **NVMe** | PCIe: about 8 GB/s for PCIe 4.0 x4, 16 GB/s for PCIe 5.0 x4 | up to 64K queues of 64K commands | SSDs. The drive sits on the PCIe bus, no separate controller |
| **Fibre Channel** | commonly 32 or 64 Gbit/s | | storage area networks (SANs): many servers to many arrays through FC switches |
| **parallel SCSI** | legacy shared bus | | gone as hardware; its command set lives on in SAS, USB and the kernel (see [SCSI inside]({{ site.baseurl }}{% link _modules/03-06-scsi.md %})) |

- SATA and SAS up to SAS-3 use 8b/10b encoding, so only 80% of the link rate carries data. PCIe 3.0 and later lose under 2%.
- NVMe's many queues are the big change: each CPU can get its own queue, with no shared lock in the kernel (see [Linux block stack]({{ site.baseurl }}{% link _perf/09-07-linux-block-stack.md %})). A NAND flash NVMe read typically takes tens of microseconds to about 100 µs.
- NVMe also runs over networks (**NVMe-oF**: TCP, RDMA or FC), and virtual machines see disks through **virtio** (`/dev/vda`) or emulated NVMe. Cloud instances often get network volumes that look like local NVMe drives ([Hypervisors]({{ site.baseurl }}{% link _modules/17-01-hypervisors.md %})).

Which interface each disk uses:

```
$ lsblk -d -o NAME,TRAN,ROTA,SIZE
NAME    TRAN ROTA  SIZE
sda     sata    1  7.3T
sdb     sas     0  1.7T
nvme0n1 nvme    0  3.5T
```

## Storage types

Storage reaches a server in four common ways. What matters for performance work is how much of it the OS can see:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 232" role="img" aria-label="Four storage types. With plain disk devices the OS sees each disk and nothing is hidden. With hardware RAID the OS sees one virtual disk; the controller, its cache and the real disks are hidden. With a storage array the OS sees a device behind an HBA; the array's RAID, cache and disks are hidden. With network storage the OS sees an NFS mount or an iSCSI disk; another server, the network and its disks are hidden.">
    <rect class="band" x="0" y="26" width="760" height="64" rx="10" />
    <rect class="band" x="0" y="118" width="760" height="110" rx="10" />
    <text class="band-label" x="16" y="58">OS sees</text>
    <text class="band-label" x="16" y="173">Hidden</text>
    <text class="edge-label" x="190" y="16">plain disks</text>
    <text class="edge-label" x="350" y="16">hardware RAID</text>
    <text class="edge-label" x="510" y="16">storage array</text>
    <text class="edge-label" x="670" y="16">network storage</text>
    <path class="edge" d="M350 78V130M510 78V130M670 78V130" />
    <g class="node node--ok"><rect x="120" y="38" width="140" height="40" rx="8" /><text x="190" y="58">sda sdb sdc</text></g>
    <g class="node node--proc"><rect x="280" y="38" width="140" height="40" rx="8" /><text x="350" y="58">sda</text></g>
    <g class="node node--proc"><rect x="440" y="38" width="140" height="40" rx="8" /><text x="510" y="58">sda via HBA</text></g>
    <g class="node node--proc"><rect x="600" y="38" width="140" height="40" rx="8" /><text x="670" y="58">NFS, iSCSI</text></g>
    <g class="node node--muted"><rect x="120" y="130" width="140" height="86" rx="8" /><text x="190" y="173">nothing</text></g>
    <g class="node node--call"><rect x="280" y="130" width="140" height="86" rx="8" /><text x="350" y="152">controller</text><text x="350" y="173">cache</text><text x="350" y="194">disks</text></g>
    <g class="node node--call"><rect x="440" y="130" width="140" height="86" rx="8" /><text x="510" y="152">RAID</text><text x="510" y="173">big cache</text><text x="510" y="194">many disks</text></g>
    <g class="node node--call"><rect x="600" y="130" width="140" height="86" rx="8" /><text x="670" y="152">server</text><text x="670" y="173">network</text><text x="670" y="194">its disks</text></g>
  </svg>
  <figcaption>The more layers between the OS and the disks, the less the OS's metrics tell you</figcaption>
</figure>

| Type | What it is | Performance notes |
|---|---|---|
| **disk devices** (JBOD) | each disk on a simple controller, managed by the OS | easiest to analyze: every disk has its own stats |
| **hardware RAID** | a controller card combines disks into virtual disks, usually with a cache | the OS sees only the virtual disk (see the `%util` traps in [Busy disks]({{ site.baseurl }}{% link _perf/09-04-busy-disks.md %})); use the vendor's tool for the rest |
| **storage array** | an external box with many disks, RAID and gigabytes of cache, often on two paths (Linux `dm-multipath`) | the HBA and the link have their own IOPS and throughput limits |
| **network storage** | NFS or SMB (files), iSCSI or NVMe-oF (blocks), cloud volumes | analyze the server as its own system; on the client, measure latency. The network adds hops and congestion ([NFS]({{ site.baseurl }}{% link _modules/12-06-nfs.md %})) |

## RAID

**RAID** presents several disks as one bigger, faster or safer virtual disk. A **stripe** is a run of blocks spread across all the disks.

| Level | Layout | Performance |
|---|---|---|
| **0** (stripe) | blocks spread across disks, no redundancy | the fastest for both random and sequential. One failed disk loses everything |
| **1** (mirror) | every disk holds the same data | reads can use all disks; writes go to all of them, at the slowest disk's pace |
| **10** | stripes across mirrored pairs | like RAID-1, but scales with more pairs |
| **5** | stripes plus one parity block per stripe | good reads, poor small writes |
| **6** | stripes plus two parity blocks | like RAID-5, with even costlier writes |

### Why small RAID-5 writes are slow

Writing less than a full stripe means the parity must be recomputed:

1. Read the old data block.
2. Read the old parity block.
3. Compute the new parity (XOR).
4. Write the new data block and the new parity block.

One application write becomes four disk I/O: **read-modify-write**. Writes that cover a whole stripe skip the reads, so matching the stripe size to the write size helps. A battery- or flash-backed write-back cache on the controller hides the cost. If that battery fails, many controllers switch to write-through, and write latency jumps without any other warning.

### Hardware or software RAID

| | Hardware RAID | Software RAID (`md`, LVM RAID, ZFS) |
|---|---|---|
| parity work | on the card | on the host CPUs, which have cycles to spare today |
| observability | the OS sees only the virtual disk | the OS sees and measures every member disk |
| failure | a dead card can lock up the array | the disks move to any Linux machine |

Software RAID on Linux shows its state in `/proc/mdstat`. Both kinds run background work that competes with yours: rebuilds, periodic consistency checks ("patrol reads" on controllers, scheduled `md` checks), and cache flushes. `md` limits rebuild speed with `/proc/sys/dev/raid/speed_limit_min` and `speed_limit_max`.

> **Key idea:** the interface sets the ceiling (NVMe's many queues remove the old single-queue limit), and the storage type decides how much you can see. Every layer of RAID, cache or network between the OS and the disks hides work the OS can't measure.
