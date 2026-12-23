---
title: "Burstable CPU"
order: 2
level: ec2
summary: "How T instances earn and spend CPU credits, what baseline means, Standard against Unlimited mode, and the metrics and alarms that show when a T type is the wrong choice."
topics: ["T instances", "CPU credits", "Unlimited mode", "CPUCreditBalance"]
takeaways:
  - "A T instance earns credits at a fixed rate and spends them above its baseline; one credit is one vCPU at 100% for a minute."
  - "A `t3.large` has a 30% baseline per vCPU, earns 36 credits an hour and banks at most 24 hours of them, 864."
  - "T3, T3a, T4g, T8i and T9g launch in Unlimited mode: they never throttle, and average use above baseline is billed extra."
  - "In Standard mode an empty balance throttles the CPU to baseline, so alarm on `CPUCreditBalance` there."
  - "A T instance that bursts all day costs more than an `m` of the same size; move to `m` or `c` past the break-even."
---

## Why T instances exist

Most small servers are idle most of the time: a bastion, a staging API, a build agent between builds, a Jenkins controller. Paying for full CPU on those wastes money. The **T family** (`t3`, `t3a`, `t4g`, `t8i`, `t9g`, and the old `t2`) sells a low steady share of the CPU, the **baseline**, and lets the instance go above it when it needs to, paid for with **CPU credits** it earned while it was quiet.

| Type | CPU | Notes |
|---|---|---|
| `t3` | Intel | the long-time default for x86 |
| `t3a` | AMD | cheaper than `t3` |
| `t4g` | Graviton2, arm64 | cheaper than `t3`, needs arm64 images |
| `t8i` | newer Intel | newer generation of x86 burstable |
| `t9g` | Graviton5, arm64 | newest arm64 burstable |
| `t2` | Intel, older | previous generation, keep only if you must |

Sizes run from `nano` (2 vCPUs, 0.5 GiB of memory) up to `2xlarge`.

## Credits and baseline

A **CPU credit** is one vCPU running at 100% for one minute. Two vCPUs at 25% for two minutes is also one credit. The instance does the accounting continuously, at a millisecond scale, so a short spike costs only a fraction of a credit.

- It **earns** credits at a fixed rate per hour, set by its size.
- It **spends** credits whenever CPU use is above the baseline.
- The difference is the **balance**. The balance has a ceiling, the credits the instance can earn in 24 hours. Credits earned beyond it are thrown away.

<figure class="flow" style="--w: 720px">
  <svg viewBox="-2 -2 724 226" role="img" aria-label="Credit flow of a burstable instance. At the top, credits are earned at a fixed rate into the balance, which is capped at 24 hours of earnings. When CPU use is above baseline, the balance is spent. When the balance is empty, Standard mode throttles the instance to its baseline, while Unlimited mode spends surplus credits and bills the average above baseline over 24 hours.">
    <defs><marker id="a0902-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="0" y="0" width="200" height="50" rx="6" /><text x="100" y="25">earn: fixed rate</text></g>
    <g class="node node--ok"><rect x="260" y="0" width="200" height="50" rx="6" /><text x="360" y="25">credit balance</text></g>
    <g class="node node--proc"><rect x="520" y="0" width="200" height="50" rx="6" /><text x="620" y="25">CPU above baseline</text></g>
    <path class="edge" d="M200 25H260" marker-end="url(#a0902-arrow)" />
    <path class="edge" d="M520 25H460" marker-end="url(#a0902-arrow)" />
    <text class="edge-label" x="230" y="16">+</text>
    <text class="edge-label" x="490" y="16">-</text>
    <text class="edge-label" x="470" y="76">balance reaches 0</text>
    <path class="edge" d="M360 50V90" />
    <path class="edge" d="M360 90H180V130" marker-end="url(#a0902-arrow)" />
    <path class="edge" d="M360 90H540V130" marker-end="url(#a0902-arrow)" />
    <g class="node node--call"><rect x="40" y="130" width="280" height="86" rx="6" /><text x="180" y="156">Standard mode</text><text x="180" y="180">CPU drops to baseline</text><text x="180" y="200">until credits are earned</text></g>
    <g class="node node--call"><rect x="400" y="130" width="280" height="86" rx="6" /><text x="540" y="156">Unlimited mode</text><text x="540" y="180">full speed on surplus</text><text x="540" y="200">credits, may be billed</text></g>
  </svg>
  <figcaption>Credits flow into a capped balance and out when CPU is above baseline; the mode decides what happens at zero</figcaption>
</figure>

The baseline is a percentage of one vCPU, and CloudWatch shows CPU use per vCPU too, so a `t3.large` sitting exactly at its baseline reads 30% in `CPUUtilization`.

| Size (T3) | vCPUs | Credits earned per hour | Balance ceiling | Baseline per vCPU |
|---|---|---|---|---|
| `t3.nano` | 2 | 6 | 144 | 5% |
| `t3.micro` | 2 | 12 | 288 | 10% |
| `t3.small`, `t3.medium` | 2 | 24 | 576 | 20% |
| `t3.large` | 2 | 36 | 864 | 30% |
| `t3.xlarge` | 4 | 96 | 2,304 | 40% |
| `t3.2xlarge` | 8 | 192 | 4,608 | 40% |

The formula behind it: credits per hour = baseline % x vCPUs x 60. For `t3.nano`, 2 x 5% x 60 = 6. The `t3a`, `t4g`, `t8i` and `t9g` rows match for the sizes they offer, and `t2` has smaller numbers.

Credits on a running instance never expire. When you stop a current-generation T instance, its balance stays for 7 days, so a quick stop and start loses nothing. A `t2` loses its balance at stop.

## Standard and Unlimited

| | **Standard** | **Unlimited** |
|---|---|---|
| Balance at zero | CPU is held at the baseline until credits are earned again | the instance keeps full speed by spending **surplus credits** |
| Default for | `t2`, and `t3` on a Dedicated Host | `t3`, `t3a`, `t4g`, `t8i`, `t9g` |
| Extra cost | none | none while the average CPU over a rolling 24 hours is at or below baseline; above it you pay a flat charge per vCPU-hour for the surplus |
| Risk | slow service during a long busy spell | a bigger bill during a long busy spell |

Unlimited mode is the safe default for services because it never turns a traffic spike into a throttled API. Its cost is that a mistake, such as a runaway process, shows up on the bill instead of in a slow response. Surplus credits are paid down first by the credits the instance earns later; only the part that is not paid down is charged, and a stop, a terminate or a switch to Standard settles what is still owed.

> **Note:** Launch Spot Instances of T types in Standard mode. A Spot instance that runs hot from its first minute has no idle time to earn credits, so Unlimited mode would charge surplus credits straight away.

### Is a T type the right choice?

A T instance is cheaper than an equivalent `m` instance only while the average CPU stays below a **break-even** point. For a `t3.large` against an `m5.large`, the docs give about 42.5% average CPU over the day. Above that, the T costs more, and a `t3` that runs flat out all day costs about 1.5 times the matching `m5`. The rule in practice:

| What the CPU graph looks like | Use |
|---|---|
| mostly near zero, short bursts (bastion, tool host, staging, build controller) | a T type, Unlimited mode |
| steady 40% to 100% for hours | `m`, `c` or their Graviton versions |
| unknown | start with a T type, watch the metrics below for two weeks, then decide |

## Setting and watching the mode

```
aws ec2 run-instances --image-id ami-0abcdef1234567890 --instance-type t4g.small --subnet-id subnet-0abc123def456789a --credit-specification CpuCredits=standard
aws ec2 describe-instance-credit-specifications --instance-ids i-0abc123def456789a
aws ec2 modify-instance-credit-specification --instance-credit-specifications "InstanceId=i-0abc123def456789a,CpuCredits=unlimited"
aws ec2 modify-default-credit-specification --instance-family t3 --cpu-credits standard
```

The last command changes the default for one family, per Region, for new launches in the account (the console wizard has its own choice that overrides it). The setting can be changed once in any 5 minutes and four times a day.

CloudWatch publishes four credit metrics for each T instance, every five minutes:

| Metric | Meaning | Alarm on it when |
|---|---|---|
| `CPUCreditBalance` | credits banked now | Standard mode: the balance is near zero for a long time |
| `CPUCreditUsage` | credits spent in the period | you want to see the burst rate |
| `CPUSurplusCreditBalance` | surplus credits spent while the balance was zero | Unlimited mode: it keeps growing |
| `CPUSurplusCreditsCharged` | surplus credits that you will pay for | above zero on a regular basis: resize or switch family |

The CloudWatch section shows how to build the alarm; the metric names are the part to remember. A balance that falls for days, or surplus charges every day, means the instance is too small for its job.

> **Key idea:** a T instance trades a low baseline for the right to burst on credits, so use it for hosts that are idle most of the day, run it in Unlimited mode for services, and move to an `m` or `c` type as soon as the credit metrics show it is always busy.
