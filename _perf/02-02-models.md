---
title: "Models"
order: 2
level: methods
summary: "Two simple pictures of a system: a box under test with noise around it, and a queue in front of a server."
topics: ["SUT", "perturbations", "queueing"]
takeaways:
  - "Model a system as a workload applied to a system under test, then look for perturbations."
  - "Backups, scheduled jobs, other users and other tenants can all disturb your results."
  - "Drawing a map of all the components often reveals interference nobody thought about."
  - "Most resources are a queue in front of a service center, so response time is wait time plus service time."
---

## The system under test

The simplest model: you apply a **workload** to a **system under test** (SUT) and measure what comes out.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 132" role="img" aria-label="A workload goes into the system under test, and performance results come out. Perturbations from outside also act on the system under test.">
    <defs><marker id="models-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 92H256" marker-end="url(#models-head)" />
    <path class="edge" d="M462 92H556" marker-end="url(#models-head)" />
    <path class="edge" d="M360 40V56" style="stroke-dasharray: 5 4" marker-end="url(#models-head)" />
    <text class="edge-label" x="209" y="82">input</text>
    <text class="edge-label" x="509" y="82">output</text>
    <g class="node node--muted"><rect x="235" y="4" width="250" height="34" rx="8" /><text x="360" y="21">perturbations</text></g>
    <g class="node node--proc"><rect x="10" y="70" width="150" height="44" rx="8" /><text x="85" y="92">workload</text></g>
    <g class="node node--call"><rect x="258" y="60" width="202" height="64" rx="8" /><text x="359" y="92">system under test</text></g>
    <g class="node node--ok"><rect x="558" y="70" width="150" height="44" rx="8" /><text x="633" y="92">results</text></g>
  </svg>
  <figcaption>The results depend on the workload, and on everything else touching the system</figcaption>
</figure>

**Perturbations** are anything else that affects the results: scheduled jobs, backups, other users, other workloads. Their source is often not obvious.

| Where it gets harder | Why |
|---|---|
| cloud | other tenants on the same physical host affect you, and you can't see them from inside your guest |
| distributed systems | one request may cross load balancers, proxies, web, cache, app and database servers, and storage |

Just drawing a map of all the components often reveals a source of interference nobody thought about.

## The queueing system

Many resources behave like a **queue** in front of a **service center**: requests arrive, wait their turn, get served and leave. Disks are the classic example.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 172" role="img" aria-label="Requests arrive, wait in a queue, are handled by the service center and complete. Time in the queue plus service time make up the response time.">
    <defs><marker id="models-q-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M124 62H166" marker-end="url(#models-q-head)" />
    <path class="edge" d="M326 62H376" marker-end="url(#models-q-head)" />
    <path class="edge" d="M550 62H596" marker-end="url(#models-q-head)" />
    <text class="edge-label" x="247" y="32">queue</text>
    <g class="node node--muted"><rect x="2" y="40" width="120" height="44" rx="8" /><text x="62" y="62">arrivals</text></g>
    <g class="node node--call"><rect x="170" y="45" width="34" height="34" rx="6" /></g>
    <g class="node node--call"><rect x="210" y="45" width="34" height="34" rx="6" /></g>
    <g class="node node--call"><rect x="250" y="45" width="34" height="34" rx="6" /></g>
    <g class="node node--call"><rect x="290" y="45" width="34" height="34" rx="6" /></g>
    <g class="node node--proc"><rect x="378" y="34" width="170" height="56" rx="8" /><text x="463" y="62">service center</text></g>
    <g class="node node--ok"><rect x="598" y="40" width="120" height="44" rx="8" /><text x="658" y="62">done</text></g>
    <path class="edge" d="M170 100V110H324V100" />
    <path class="edge" d="M378 100V110H548V100" />
    <text class="edge-label" x="247" y="128">wait time</text>
    <text class="edge-label" x="463" y="128">service time</text>
    <path class="edge" d="M170 138V148H548V138" />
    <text class="edge-label" x="359" y="166">response time</text>
  </svg>
  <figcaption>When requests arrive faster than they are served, the queue and the wait grow</figcaption>
</figure>

With this model you can **predict** how response time gets worse as load grows. A whole environment can be modeled as a network of such queues. The math (queueing theory) comes later in this section.

> **Key idea:** a system under test is never alone, so look for perturbations. Most resources are a queue plus a server, and response time is wait time plus service time.
