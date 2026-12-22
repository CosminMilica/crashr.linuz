---
title: "Planning for load"
order: 10
level: methods
summary: "Find the resource that runs out first, test fewer configurations, and scale up, out or by shards."
topics: ["capacity", "resource limits", "autoscaling", "sharding"]
takeaways:
  - "Express each request in resource use, extrapolate, and the first resource to hit 100% is your bottleneck."
  - "Example: 8 CPUs at 50% serving 800 req/s means 0.5% of a CPU per request and a limit near 1,600 req/s."
  - "Compare the limit with your peak, not your average; 100,000 requests a day is about 1/s only on average."
  - "Factor analysis: start at maximum, drop one factor at a time, and give up what saves most while meeting the target."
  - "Scale vertically (bigger), horizontally (more behind a load balancer) or by sharding; one hot shard caps the system."
---

## What capacity planning asks

**Capacity planning** asks how much load a system can handle and how it will cope as load grows. Modeling, covered in [Modeling scale]({{ site.baseurl }}{% link _perf/02-09-modeling-scale.md %}), is one way to answer. This module adds two simpler methods and the usual ways to scale. Plan against a number: a target such as "p99 under 200 ms at 5,000 requests/s" tells you when you have enough.

## Resource limits

Find the resource that will become the bottleneck first, and the load at which it does.

1. Measure the rate of requests the server handles, over time.
2. Measure hardware and software resource usage, over time.
3. Express requests in terms of the resources each one uses.
4. Extrapolate to the known (or tested) limit of each resource. The first to hit 100% is your bottleneck.

First decide what a "request" is for this server: an HTTP request for a web server, a query for a database, an operation for a file server. Then watch the resources:

| Kind | Resources |
|---|---|
| Hardware | CPU utilization, memory, disk IOPS, disk throughput, disk space, network throughput |
| Software | virtual memory, processes and threads, file descriptors |
| Containers | cgroup limits: CPU quota, `memory.max`, `pids.max` (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})) |

> **Note:** in a container, a software limit often runs out long before the hardware does. A CPU quota throttles the container while the host still looks idle.

### A worked example

A server handles 800 requests/s, and its busiest resource is its 8 CPUs at 50% average utilization.

```
CPU per request  = 8 CPUs × 50% / 800 req/s  = 0.5% of a CPU
max requests/s   = 8 CPUs × 100% / 0.5%      = 1,600 req/s
```

At about 1,600 requests/s the CPUs are 100% busy. That is a best case: something else may run out first, and latency rises well before 100% (see the queueing part of [Modeling scale]({{ site.baseurl }}{% link _perf/02-09-modeling-scale.md %})). With monitoring history you get many points instead of one, and a better line:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 296" role="img" aria-label="CPU utilization against requests per second. Measured points between 150 and 800 requests per second fall on a line. Extending the line reaches 100 percent CPU at about 1,600 requests per second.">
    <rect class="band" x="60" y="10" width="610" height="236" rx="10" />
    <path class="edge" d="M80 30L640 30" stroke-dasharray="3 6" />
    <path class="edge" d="M80 230L528 30" stroke-dasharray="8 6" />
    <path class="edge" d="M528 30L528 230" stroke-dasharray="3 6" />
    <g class="node node--proc"><rect x="117" y="205" width="10" height="10" rx="5" /></g>
    <g class="node node--proc"><rect x="159" y="189" width="10" height="10" rx="5" /></g>
    <g class="node node--proc"><rect x="192.6" y="171" width="10" height="10" rx="5" /></g>
    <g class="node node--proc"><rect x="229" y="159" width="10" height="10" rx="5" /></g>
    <g class="node node--proc"><rect x="265.4" y="139" width="10" height="10" rx="5" /></g>
    <g class="node node--proc"><rect x="299" y="125" width="10" height="10" rx="5" /></g>
    <g class="node node--call"><rect x="523" y="25" width="10" height="10" rx="5" /></g>
    <text class="edge-label" x="558" y="50">limit</text>
    <text class="edge-label" x="80" y="266">0</text>
    <text class="edge-label" x="220" y="266">500</text>
    <text class="edge-label" x="360" y="266">1,000</text>
    <text class="edge-label" x="500" y="266">1,500</text>
    <text class="edge-label" x="640" y="266">2,000</text>
    <text class="edge-label" x="40" y="234">0%</text>
    <text class="edge-label" x="40" y="134">50%</text>
    <text class="edge-label" x="40" y="34">100%</text>
    <text class="edge-label" x="197.6" y="140">measured</text>
    <text class="edge-label" x="360" y="290">requests/s →</text>
  </svg>
  <figcaption>Fit a line through measured points and extend it to 100%</figcaption>
</figure>

### Is that enough?

Compare the limit with your **peak**, not your average. 100,000 requests a day is about 1 request/s on average, but if most of them arrive in the minutes after a newsletter goes out, the peak is hundreds per second. Look at daily patterns in your monitoring to find the real peak.

## Factor analysis

When you buy or size a system, many factors can change: CPU count, memory, disks or flash, network cards, RAID level, compression, encryption. Testing every combination explodes: 8 on/off factors already need 2⁸ = 256 tests. Instead:

1. Test with every factor at its maximum.
2. Change one factor at a time and measure the drop.
3. Note each factor's performance drop and its cost saving.
4. Starting from the maximum, give up the factors that save the most money while the combined drop still meets the target.
5. Test the chosen configuration to confirm.

That is about 10 tests for 8 factors. For example, a storage server must deliver 1.5 GB/s, and the maximum configuration does 3 GB/s:

| Change | Measured drop | Throughput left |
|---|---|---|
| 2 CPUs instead of 4 | 25% | 3 × 0.75 = 2.25 GB/s |
| plus 1 network card instead of 2 | 20% | 2.25 × 0.80 = 1.8 GB/s |
| plus compression on | 40% | 1.8 × 0.60 = 1.08 GB/s, too slow |

The first two changes meet the target, so you keep the rest at maximum and test that configuration: factors don't always combine as neatly as multiplication suggests.

## Scaling

| Strategy | How | Fits |
|---|---|---|
| **Vertical** | a bigger machine: more CPUs, memory, faster disks | simple, but has a ceiling and a big price step |
| **Horizontal** | more machines behind a **load balancer** that makes them look like one | stateless services, cloud instances |
| **Sharding** | split the data by a key, each part with its own database | databases too big or busy for one server |

The cloud makes horizontal scaling fine-grained: you add small instances one at a time, so you need less up-front planning. **Autoscaling** does it for you based on a metric:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 220" role="img" aria-label="Clients reach a load balancer, which spreads requests over instances 1 to 3. An autoscaler watches their average CPU and adds a fourth instance, or removes one, to stay near its target.">
    <defs><marker id="plan-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M360 71L438 30" marker-end="url(#plan-head)" />
    <path class="edge" d="M360 85L438 85" marker-end="url(#plan-head)" />
    <path class="edge" d="M360 99L438 140" marker-end="url(#plan-head)" />
    <path class="edge" d="M360 100L438 190" stroke-dasharray="6 5" marker-end="url(#plan-head)" />
    <path class="edge" d="M130 85H178" marker-end="url(#plan-head)" />
    <path class="edge" d="M620 105L582 178" marker-end="url(#plan-head)" />
    <path class="edge" d="M582 40L620 70" marker-end="url(#plan-head)" />
    <text class="edge-label" x="632" y="40">avg CPU</text>
    <text class="edge-label" x="648" y="160">add or</text>
    <text class="edge-label" x="648" y="176">remove</text>
    <g class="node node--muted"><rect x="1" y="65" width="128" height="40" rx="8" /><text x="65" y="85">clients</text></g>
    <g class="node node--call"><rect x="180" y="65" width="178" height="40" rx="8" /><text x="269" y="85">load balancer</text></g>
    <g class="node node--proc"><rect x="440" y="10" width="140" height="40" rx="8" /><text x="510" y="30">instance 1</text></g>
    <g class="node node--proc"><rect x="440" y="65" width="140" height="40" rx="8" /><text x="510" y="85">instance 2</text></g>
    <g class="node node--proc"><rect x="440" y="120" width="140" height="40" rx="8" /><text x="510" y="140">instance 3</text></g>
    <g class="node node--muted"><rect x="440" y="175" width="140" height="40" rx="8" stroke-dasharray="6 5" /><text x="510" y="195">instance 4</text></g>
    <g class="node node--ok"><rect x="600" y="70" width="138" height="40" rx="8" /><text x="669" y="90">autoscaler</text></g>
  </svg>
  <figcaption>Horizontal scaling: more small instances behind a load balancer, sized by an autoscaler</figcaption>
</figure>

| Platform | Autoscaler |
|---|---|
| AWS | auto scaling group (ASG) with a target tracking policy, for example 60% average CPU |
| Kubernetes | HorizontalPodAutoscaler (HPA): scales Pods on CPU, memory or custom metrics |

For sharding, the **shard key** is the critical choice: split customers by name range or by a hash of their ID, and check the load spreads evenly. One hot shard caps the whole system.

> **Key idea:** find the resource that runs out first, extrapolate to it from measured data, and compare that limit with your peak, not your average. Then scale up, out, or by shards.
