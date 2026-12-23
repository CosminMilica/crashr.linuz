---
title: "Lifecycle"
order: 7
level: ec2
summary: "The instance states and what each one bills, what stop, hibernate, reboot and terminate keep or lose, protection against accidents, and how EC2 reacts to failing hardware."
topics: ["instance states", "stop and hibernate", "termination protection", "instance store"]
takeaways:
  - "You pay for compute only in `running`, or in `stopping` when hibernating; EBS volumes and Elastic IPs are billed in every state."
  - "Reboot keeps the host and instance store; stop and start usually moves the host, wipes instance store and changes the public IP."
  - "Hibernate must be enabled at launch, needs an encrypted EBS root volume large enough for the RAM, and lasts at most 60 days."
  - "Termination and stop protection block API calls only, not an OS shutdown, an AWS event or Auto Scaling."
  - "An EBS root volume is deleted on termination by default, and volumes you attach afterwards are kept and keep billing."
---

## States and billing

An instance is always in one state, and the state decides both what you can do and what you pay.

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -16 764 218" role="img" aria-label="Instance state machine. Launch leads to pending, then running. From running, stop or hibernate leads to stopping and then stopped; start leads from stopped back to pending. Terminate leads from running to shutting-down and then terminated, which is final.">
    <defs><marker id="a0907-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="0" y="40" width="130" height="46" rx="6" /><text x="65" y="55">pending</text><text x="65" y="74">not billed</text></g>
    <g class="node node--ok"><rect x="190" y="40" width="130" height="46" rx="6" /><text x="255" y="55">running</text><text x="255" y="74">billed</text></g>
    <g class="node node--call"><rect x="380" y="40" width="130" height="46" rx="6" /><text x="445" y="55">stopping</text><text x="445" y="74">see note</text></g>
    <g class="node node--muted"><rect x="570" y="40" width="190" height="46" rx="6" /><text x="665" y="55">stopped</text><text x="665" y="74">storage billed</text></g>
    <g class="node node--muted"><rect x="0" y="150" width="130" height="46" rx="6" /><text x="65" y="165">launch</text><text x="65" y="184">RunInstances</text></g>
    <g class="node node--call"><rect x="190" y="150" width="150" height="46" rx="6" /><text x="265" y="165">shutting-down</text><text x="265" y="184">not billed</text></g>
    <g class="node node--muted"><rect x="400" y="150" width="130" height="46" rx="6" /><text x="465" y="165">terminated</text><text x="465" y="184">gone</text></g>
    <path class="edge" d="M130 63H190" marker-end="url(#a0907-arrow)" />
    <path class="edge" d="M320 63H380" marker-end="url(#a0907-arrow)" />
    <path class="edge" d="M510 63H570" marker-end="url(#a0907-arrow)" />
    <path class="edge" d="M665 40V10H65V40" marker-end="url(#a0907-arrow)" />
    <path class="edge" d="M65 150V86" marker-end="url(#a0907-arrow)" />
    <path class="edge" d="M255 86V150" marker-end="url(#a0907-arrow)" />
    <path class="edge" d="M340 173H400" marker-end="url(#a0907-arrow)" />
    <text class="edge-label" x="350" y="32">stop, hibernate</text>
    <text class="edge-label" x="365" y="2">start</text>
    <text class="edge-label" x="300" y="122">terminate</text>
  </svg>
  <figcaption>Billing follows the state: compute is charged while running, and stopped instances cost only their volumes</figcaption>
</figure>

| State | Compute billed? | Notes |
|---|---|---|
| `pending` | no | booting after launch or start |
| `running` | yes, per second with a 60-second minimum | the minimum applies at every start from `stopped` |
| `stopping` | no, except when hibernating | a hibernating instance is billed until it reaches `stopped` |
| `stopped` | no | EBS volumes, Elastic IPs and snapshots still bill |
| `shutting-down`, `terminated` | no | a terminated instance stays visible for a short while, then disappears |

A terminated instance cannot be recovered. A Reserved Instance that matched it keeps billing until its term ends.

## What each action keeps

| | Reboot | Stop, then start | Hibernate, then start | Terminate |
|---|---|---|---|---|
| Host machine | same | usually a new one | usually a new one | none |
| Private IPv4, IPv6 | kept | kept | kept | released |
| Public IPv4 | kept | **new**, unless an Elastic IP is used | **new**, unless an Elastic IP is used | released |
| Elastic IP | kept | kept | kept | detached |
| Instance store data | kept | **erased** | **erased** | erased |
| RAM contents | lost | lost | saved on the root volume | lost |
| EBS root volume | kept | kept | kept | deleted by default |

Reboot an instance through EC2 (`reboot-instances`) rather than the operating system command when you can, and expect stop and start to be the standard first move for a host with a failing status check: it usually lands the instance on healthy hardware.

```
aws ec2 reboot-instances --instance-ids i-0abc123def456789a
aws ec2 stop-instances --instance-ids i-0abc123def456789a
aws ec2 start-instances --instance-ids i-0abc123def456789a
aws ec2 stop-instances --instance-ids i-0abc123def456789a --hibernate
aws ec2 terminate-instances --instance-ids i-0abc123def456789a
```

### Hibernate

Hibernation writes the RAM to the root volume and stops, then restores it at the next start, so processes continue where they were. It suits a development host with a long warm-up, not a service. The conditions:

- Turn it on **at launch** (`--hibernation-options Configured=true`); an existing instance cannot be switched.
- The root volume must be EBS and **encrypted**, and large enough for the RAM plus your data.
- The AMI must support it (current Amazon Linux does), and Linux instances may have at most 150 GiB of RAM.
- Not for instances in an Auto Scaling group or used by ECS. The longest a hibernated instance can stay hibernated is 60 days.

## Storage at the end of life

The **root volume type** of the AMI decides how the instance behaves in these states. With an **EBS root** the instance can be stopped, resized and recovered, and the volume outlives it unless told otherwise. **Instance store** disks are local to the host: fast, included in the price, and gone when the instance stops, hibernates or terminates, or when its type changes. An instance whose root is on instance store cannot be stopped at all. Keep only caches, scratch space and data that is replicated elsewhere on them, and see the EBS section for volumes that last.

| Volume | `DeleteOnTermination` default |
|---|---|
| root volume attached at launch | `true`: deleted |
| data volume attached at launch in the console | `false`: kept |
| data volume attached at launch with the CLI or API | `true`: deleted |
| any volume attached after launch | `false`: kept, and billed until you delete it |

Check the flag explicitly. To keep the root volume of an important host for forensics or a rebuild:

```
aws ec2 modify-instance-attribute --instance-id i-0abc123def456789a --block-device-mappings "[{\"DeviceName\":\"/dev/xvda\",\"Ebs\":{\"DeleteOnTermination\":false}}]"
```

## Protection against accidents

| Setting | Blocks | Does not block |
|---|---|---|
| **Termination protection** (`DisableApiTermination`) | `TerminateInstances` from the console, CLI and API | OS shutdown if the shutdown behavior is `terminate`; Auto Scaling scale-in and replacement; AWS scheduled events |
| **Stop protection** (`DisableApiStop`) | stop, and terminate, through the API | shutdown from inside the OS; scheduled events; Auto Scaling |
| **Shutdown behavior** (`InstanceInitiatedShutdownBehavior`) | decides what `shutdown -h` does: `stop` (default) or `terminate` | |

```
aws ec2 modify-instance-attribute --instance-id i-0abc123def456789a --disable-api-termination
aws ec2 modify-instance-attribute --instance-id i-0abc123def456789a --disable-api-stop
aws ec2 modify-instance-attribute --instance-id i-0abc123def456789a --instance-initiated-shutdown-behavior terminate
```

Use termination protection on the few hosts that are pets (a build server with its cache, a self-managed database) and not on cattle. Protection does not work for Spot Instances, and in an Auto Scaling group you use **instance scale-in protection** instead.

## Failing hardware

EC2 runs **status checks** every minute. The **system** check watches the host (power, network, the hypervisor) and the **instance** check watches your operating system (kernel panic, bad network config). Both feed CloudWatch metrics such as `StatusCheckFailed_System`.

| Event | What EC2 does | What you do |
|---|---|---|
| system check fails | **automatic recovery** (default on supported types) restarts the instance on other hardware, with the same IDs and IPs; it looks like an unplanned reboot and RAM is lost | alarm on it, and check that the service came back |
| instance check fails | nothing | reboot, or stop and start; read the console output |
| **scheduled retirement** of the host | an email, then an EBS-backed instance is stopped (instance store: terminated) | start it again to move to new hardware, before the date |

```
aws ec2 describe-instance-status --filters Name=event.code,Values=instance-retirement --query "InstanceStatuses[].[InstanceId,Events[0].NotBefore]" --output text
```

Recovery protects one instance, not a service. For a service, run several instances in different zones behind a load balancer, and let Auto Scaling replace the dead ones.

> **Key idea:** know which of stop, hibernate and terminate keeps what (instance store and the public IP are the usual losses), set `DeleteOnTermination` and protection on purpose, and treat an instance as replaceable: recovery saves one host, redundancy saves the service.
