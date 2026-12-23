---
title: "Instance types"
order: 1
level: ec2
summary: "How to read an instance type name, which family fits which job, Graviton (arm64) against x86, and how vCPU quotas limit what you can launch."
topics: ["instance type", "Graviton", "Nitro", "vCPU quota"]
takeaways:
  - "A name like `m7g.xlarge` is series, generation, options and size: general purpose, 7th generation, Graviton, `xlarge`."
  - "Pick the series by the scarce resource: `m` is balanced, `c` has more CPU, `r` more memory, `t` bursts, `i` has fast local disks."
  - "An AMI is built for one CPU architecture, so Graviton (`arm64`) needs an arm64 AMI and arm64 container images."
  - "On-Demand quotas count vCPUs per family group, not instances; stopped instances do not count but unused Capacity Reservations do."
  - "Resize an EBS-backed instance by stopping it, changing the type and starting it, within the same CPU architecture."
---

## What an instance type is

An **instance type** fixes the hardware your instance gets: the CPU, the memory, the network speed, the local storage and any accelerator. You choose it at launch, you pay per second for it while the instance runs, and you can change it later. Because billing is by the second, the cheapest way to pick one is to launch two or three candidates, run your own load against them and compare. Do not guess from a spec sheet.

The shop's API containers, its queue workers and a small build agent are three different jobs, and they should not all land on the same type.

## Reading the name

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>m</code><small>series: general purpose</small></span>
    <span class="part part--2"><code>7</code><small>generation</small></span>
    <span class="part part--3"><code>g</code><small>option: Graviton CPU</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--4"><code>xlarge</code><small>size</small></span>
  </div>
  <figcaption>The type <code>m7g.xlarge</code>: the part before the dot is the instance family, the part after it is the size</figcaption>
</figure>

| Part | Meaning | Examples |
|---|---|---|
| Series | the kind of workload the hardware is tuned for | `m` general purpose, `c` compute, `r` memory, `t` burstable, `i` storage, `g` and `p` GPU |
| Generation | a number; higher is newer | `5`, `6`, `7`, `8` |
| Options | letters that add a feature | `a` AMD CPU, `i` Intel CPU, `g` Graviton CPU, `d` local instance store disks, `n` more network and EBS bandwidth, `e` extra memory or storage |
| Size | how much of the family you get | `medium`, `large`, `xlarge`, `2xlarge` and so on, up to `metal` for bare metal |

Two habits follow from this. Newer generations of the same series are usually the better buy, so check for a newer one before copying an old Terraform variable. And the size ladder only moves inside one family, so `m7g.2xlarge` and `m7g.4xlarge` differ in scale and nothing else.

## Families for the shop

| Series | Strength | Use it for |
|---|---|---|
| `m` | balanced CPU and memory | web and API servers, small databases you manage yourself, the default choice |
| `c` | more CPU per GiB of memory | CPU-bound work: encoding, batch processing, busy API tiers |
| `r`, `x`, `u` | much more memory per vCPU | caches, in-memory data stores, large heaps |
| `t` | cheap baseline CPU that can burst | idle-most-of-the-time hosts: bastions, small tools, dev boxes (next module) |
| `i`, `d` | fast local disks (instance store) | databases and queues that replicate their own data |
| `g`, `p`, `trn`, `inf` | GPUs and ML accelerators | training and inference |

Inside one family the memory per vCPU is the same at every size (a `c7g` has half the memory of an `m7g` of the same size), which is why the series is a good first filter. Find candidates with the API instead of a web page:

```
aws ec2 describe-instance-types \
  --filters Name=current-generation,Values=true Name=processor-info.supported-architecture,Values=arm64 Name=vcpu-info.default-vcpus,Values=4 Name=memory-info.size-in-mib,Values=16384 \
  --query "InstanceTypes[].InstanceType" --output text
```

That lists current-generation arm64 types with 4 vCPUs and 16 GiB. The same filters can ask for `burstable-performance-supported`, `instance-storage-supported` or `hypervisor`. AWS Compute Optimizer, once you turn it on, looks at the real CPU and memory use of your instances and suggests a smaller or different type; use it for right-sizing instead of arguing about it in a review.

## Graviton or x86

Every instance has one of two CPU architectures, and the difference decides what software runs on it.

| | x86_64 (Intel `i`, AMD `a`) | arm64 (AWS Graviton, option `g`) |
|---|---|---|
| Names | `m7i`, `m7a`, `c7i` | `m7g`, `m8g`, `c7g`, `t4g` |
| AMI and images | an `x86_64` AMI | an `arm64` AMI |
| Container images | `linux/amd64` | `linux/arm64` |
| Why choose it | software that has no arm64 build; licensing tied to x86 | AWS designs Graviton for the best price for performance, so it is the first thing to try for new Linux workloads |

An AMI is built for one architecture, so you cannot launch an arm64 AMI on an x86 type or the other way round, and you cannot resize an instance from one to the other. Your build pipeline must produce both architectures (multi-architecture images, or one build job per architecture) before you can move a service. Test the arm64 build on one instance before you change a launch template.

> **Note:** Linux reports Intel and AMD machines as `x86_64` or `amd64`, whoever made the CPU. The name `amd64` is an architecture name, not a vendor name.

## Nitro and the older Xen types

Current instance types run on the **Nitro System**: dedicated cards handle networking, storage and security, and a thin hypervisor schedules CPU and memory. That is why a Nitro instance gets close to bare-metal speed, why EBS volumes show up as NVMe devices (`/dev/nvme0n1`), and why `metal` sizes exist. Older families (M4, C4, T2 and earlier) still run on the Xen hypervisor. You will meet them only in old stacks; moving to a current generation is usually a one-line change of the instance type plus a check that the AMI has the ENA and NVMe drivers.

## Limits and changing the type

**Quotas.** On-Demand limits are counted in vCPUs, for a group of families together: one quota for the standard families (A, C, D, H, I, M, R, T and Z), and separate ones for G and VT, P, X, high memory, Inf, Trn and others. A quota of 256 vCPUs allows 32 `m5.2xlarge` (8 vCPUs each) or 16 `c5.4xlarge` (16 each). Instances that are pending, stopping, stopped or hibernated do not count, while a Capacity Reservation counts even when empty. A new account starts low and EC2 raises the numbers as you use them, but a launch that fails with `InstanceLimitExceeded` is a quota problem: ask for an increase in Service Quotas. `InsufficientInstanceCapacity` is different: AWS has no room for that type in that zone right now, so try another type or zone.

**Changing the type.** For an EBS-backed instance, stop it, change the attribute and start it:

```
aws ec2 stop-instances --instance-ids i-0abc123def456789a
aws ec2 modify-instance-attribute --instance-id i-0abc123def456789a --instance-type "{\"Value\": \"m7g.2xlarge\"}"
aws ec2 start-instances --instance-ids i-0abc123def456789a
```

The new type must be compatible: the same processor architecture, an HVM image, and the network and storage drivers (ENA, NVMe) that the new type needs. Data on instance store disks is lost, and the instance gets a new public IPv4 address unless you gave it an Elastic IP. In an Auto Scaling group you never do this: you change the launch template and roll the group (Auto Scaling & Systems Manager section).

> **Key idea:** read the name as series, generation, options and size, choose the series by the resource you run out of first, treat arm64 versus x86 as a build decision, and size by measuring, because a resize is only one stop and start away.
