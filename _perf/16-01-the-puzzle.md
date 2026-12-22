---
title: "The puzzle"
order: 1
level: case-study
summary: "A service gets 3 to 4 times faster on a new container platform: the problem statement, first guesses, and a plan to compare both setups side by side."
topics: ["case study", "problem statement", "side by side"]
takeaways:
  - "An unexplained speedup deserves the same analysis as a regression; a win you cannot explain you cannot count on."
  - "Write your guesses down before measuring (here: isolation and bursting) and treat them as hypotheses."
  - "Compare the slow and fast systems side by side, with the same traffic and the same command on each."
  - "You need a shell on the container host; inside the container, stats are host-wide and PMCs and BPF are missing."
---

## The report

This section follows one real investigation from start to finish. The tools are the ones from earlier sections; the point is the order you use them in and what each result rules in or out.

A Java service that computes recommendations ran on cloud VMs. It has two components. One of them was moved, on its own, to a new container platform for testing, and its request latency dropped from **3 to 4 seconds** on the VMs to about **1 second** in a container. Nobody expected a win that large, so you are asked to explain it.

Start with a [problem statement]({{ site.baseurl }}{% link _perf/02-06-where-to-start.md %}):

| Question | Answer |
|---|---|
| What is the problem? | not a slowdown: an unexplained **speedup** |
| How is it measured? | request latency, 3–4 s on VMs vs ~1 s in containers |
| What changed? | platform (VM to container), CPU type, and the VM runs the whole app, the container one component |
| Why does it matter? | if containers cause it, the win is permanent. If something else does, it may vanish, or it may be applied elsewhere |

> **Note:** a surprise in the good direction deserves the same analysis as a regression. A win you can't explain is a win you can't count on.

## First guesses

Before measuring, write your guesses down so you can test them:

| Guess | Why it would help |
|---|---|
| Isolation | the component runs alone, so it has the CPU caches to itself instead of sharing them with the other component |
| Bursting | the platform may let a container use idle CPUs that belong to its neighbours |

These are hypotheses, not answers. The next modules check them one by one.

## Side by side

A load balancer sends traffic to both setups, so you can log in to a VM and to the container host **at the same time**, with the same traffic mix, and run the same command on each.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="A load balancer splits traffic between a VM running the whole app, where requests take 3 to 4 seconds, and a container host running one component in a container, where requests take about 1 second.">
    <defs><marker id="puzzle-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M172 66L249 36" marker-end="url(#puzzle-head)" />
    <path class="edge" d="M172 84L249 114" marker-end="url(#puzzle-head)" />
    <path class="edge" d="M482 30H539" marker-end="url(#puzzle-head)" />
    <path class="edge" d="M482 120H539" marker-end="url(#puzzle-head)" />
    <text class="edge-label" x="196" y="40">traffic</text>
    <text class="edge-label" x="196" y="122">traffic</text>
    <g class="node node--muted"><rect x="1" y="55" width="170" height="40" rx="8" /><text x="86" y="75">load balancer</text></g>
    <g class="node node--proc"><rect x="251" y="10" width="230" height="40" rx="8" /><text x="366" y="30">vm#: whole app</text></g>
    <g class="node node--proc"><rect x="251" y="100" width="230" height="40" rx="8" /><text x="366" y="120">host#: 1 component</text></g>
    <g class="node node--call"><rect x="541" y="10" width="158" height="40" rx="8" /><text x="620" y="30">3–4 s</text></g>
    <g class="node node--ok"><rect x="541" y="100" width="158" height="40" rx="8" /><text x="620" y="120">~1 s</text></g>
  </svg>
  <figcaption>Same traffic, same time of day: any difference comes from the setup</figcaption>
</figure>

In the next modules, `vm#` is a prompt on the VM and `host#` a prompt on the container host. Comparing live output from a slow and a fast system is one of the quickest ways to find a cause.

## Get host access

You need a shell on the container **host**, not only inside the container. From the container alone, most of the evidence is hidden or misleading:

| From inside a container | From the host |
|---|---|
| `uptime`, `/proc/stat` and `mpstat` show host-wide numbers, not yours | you see the whole machine and can filter by PID |
| no PMCs and no BPF without extra capabilities (`CAP_PERFMON`, `CAP_BPF`) | `perf`, bcc and bpftrace work normally |
| neighbours are invisible | you can see who else runs there |

The Linux course covers how [containers]({{ site.baseurl }}{% link _modules/17-02-containers.md %}) and [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) are built; the cloud section of this course covers what you can and can't see from a guest.

## The plan

Start broad, then drill down into whatever the last step found:

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 290" role="img" aria-label="Five steps, each answering one question. Statistics: which resource is the limit. Configuration: what differs between the two boxes. PMCs: how well are CPU cycles used. Software events: how often do threads switch. Tracing: how long do they stay on CPU.">
    <defs><marker id="puzzle-plan-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M106 46V62" marker-end="url(#puzzle-plan-head)" />
    <path class="edge" d="M106 106V122" marker-end="url(#puzzle-plan-head)" />
    <path class="edge" d="M106 166V182" marker-end="url(#puzzle-plan-head)" />
    <path class="edge" d="M106 226V242" marker-end="url(#puzzle-plan-head)" />
    <path class="edge" d="M212 25H259" />
    <path class="edge" d="M212 85H259" />
    <path class="edge" d="M212 145H259" />
    <path class="edge" d="M212 205H259" />
    <path class="edge" d="M212 265H259" />
    <g class="node node--proc"><rect x="1" y="5" width="210" height="40" rx="8" /><text x="106" y="25">1 statistics</text></g>
    <g class="node node--proc"><rect x="1" y="65" width="210" height="40" rx="8" /><text x="106" y="85">2 configuration</text></g>
    <g class="node node--proc"><rect x="1" y="125" width="210" height="40" rx="8" /><text x="106" y="145">3 PMCs</text></g>
    <g class="node node--proc"><rect x="1" y="185" width="210" height="40" rx="8" /><text x="106" y="205">4 software events</text></g>
    <g class="node node--proc"><rect x="1" y="245" width="210" height="40" rx="8" /><text x="106" y="265">5 tracing</text></g>
    <g class="node node--muted"><rect x="261" y="5" width="438" height="40" rx="8" /><text x="480" y="25">which resource is the limit?</text></g>
    <g class="node node--muted"><rect x="261" y="65" width="438" height="40" rx="8" /><text x="480" y="85">what differs between the boxes?</text></g>
    <g class="node node--muted"><rect x="261" y="125" width="438" height="40" rx="8" /><text x="480" y="145">how well are CPU cycles used?</text></g>
    <g class="node node--muted"><rect x="261" y="185" width="438" height="40" rx="8" /><text x="480" y="205">how often do threads switch?</text></g>
    <g class="node node--muted"><rect x="261" y="245" width="438" height="40" rx="8" /><text x="480" y="265">how long do they stay on CPU?</text></g>
  </svg>
  <figcaption>Each step answers one question and picks the next one</figcaption>
</figure>

Step 1 uses the [60-second checklist]({{ site.baseurl }}{% link _perf/01-10-first-60-seconds.md %}) and the [USE method]({{ site.baseurl }}{% link _perf/02-07-use-and-red.md %}); the rest is [drill-down analysis]({{ site.baseurl }}{% link _perf/02-08-digging-deeper.md %}). You don't know in advance how many steps you will need: you stop when the numbers add up to the effect you were asked to explain.

> **Key idea:** state the problem, write down your guesses, and set up a fair side-by-side comparison with full access before running any tool.
