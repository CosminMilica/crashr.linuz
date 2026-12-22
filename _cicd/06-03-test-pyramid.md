---
title: "The pyramid"
order: 3
level: testing
summary: "How to balance test sizes: many small tests, fewer medium, few large. Why the pyramid works and the shapes that signal trouble."
topics: ["test pyramid", "test balance", "ice-cream cone", "CI stages"]
takeaways:
  - "A healthy suite is a pyramid: a wide base of small tests, some medium, and a narrow top of large ones."
  - "Rule of thumb is about 80% small, 15% medium, 5% large; the direction matters more than the exact numbers."
  - "Cheap tests give fast feedback and pinpoint failures; broad tests break whenever anything in the system changes."
  - "Ice-cream cone, hourglass and a top that grows with each bug are the shapes that signal trouble."
  - "When a bug is found at the top, add the narrowest test that would have caught it, and run layers cheapest first in CI."
---

## The shape of a healthy suite

Small tests are cheap and reliable, large tests are expensive and give the most realistic answer. You want both, in proportions that reflect that cost. The classic picture is a **pyramid**: a wide base of small tests, a middle layer of medium ones, a narrow top of large ones.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 232" role="img" aria-label="A pyramid made of three bars. The widest bar at the bottom is small, narrow tests, in teal, labelled many, fast, precise. The middle bar is medium tests in blue. The narrow bar at the top is large end-to-end tests in amber, labelled few, slow, realistic. On the right, arrows note that cost and realism grow going up while speed and precision grow going down.">
    <defs><marker id="pyr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="171" y="10" width="180" height="60" rx="8" /><text x="261" y="30">large</text><text x="261" y="52">few, slow</text></g>
    <g class="node node--proc"><rect x="101" y="80" width="320" height="60" rx="8" /><text x="261" y="100">medium</text><text x="261" y="122">some, seconds</text></g>
    <g class="node node--ok"><rect x="1" y="150" width="520" height="70" rx="8" /><text x="261" y="173">small and narrow</text><text x="261" y="198">many, milliseconds</text></g>
    <path class="edge" d="M580 210V30" marker-end="url(#pyr-head)" />
    <text class="edge-label" x="640" y="100">realism</text>
    <text class="edge-label" x="640" y="120">and cost</text>
  </svg>
  <figcaption>Each layer up costs more to run and to keep stable, so you want fewer of them</figcaption>
</figure>

A common rule of thumb is roughly **80% small, 15% medium, 5% large** by test count. It is a starting point, not a law: a product that is mostly glue between services may need a fatter middle, and an algorithm library may need almost no large tests. What matters is the *direction*: more tests where they are cheap and precise.

## Why it works

| Layer | What it gives | What it costs |
|---|---|---|
| Small and narrow | pinpoint failures, run in seconds, run anywhere | cannot see problems between components |
| Medium | checks real wiring: a real database, a real HTTP stack | slower, needs services, more ways to be flaky |
| Large | the system as users meet it | slow, needs a full environment, hard to debug, flaky by nature |

Three effects drive the shape:

- **Feedback time.** Thousands of small tests finish in a minute. Thousands of large ones take hours.
- **Debugging time.** A failing narrow test names the culprit. A failing broad test starts an investigation.
- **Maintenance.** Broad tests break when anything in the system changes, so a big top layer taxes every change.

## The shapes that signal trouble

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 236" role="img" aria-label="Two anti-pattern shapes drawn as bars. On the left, the ice-cream cone has a wide top of manual and end-to-end tests and a thin base of unit tests. On the right, the hourglass has many small tests and many large tests but a thin middle layer of medium tests.">
    <text class="edge-label" x="165" y="14">ice-cream cone</text>
    <g class="node node--call"><rect x="1" y="30" width="330" height="56" rx="8" /><text x="166" y="58">manual + end-to-end</text></g>
    <g class="node node--muted"><rect x="61" y="96" width="210" height="56" rx="8" /><text x="166" y="124">integration</text></g>
    <g class="node node--ok"><rect x="121" y="162" width="90" height="56" rx="8" /><text x="166" y="190">unit</text></g>
    <text class="edge-label" x="530" y="14">hourglass</text>
    <g class="node node--call"><rect x="380" y="30" width="300" height="56" rx="8" /><text x="530" y="58">large</text></g>
    <g class="node node--muted"><rect x="470" y="96" width="120" height="56" rx="8" /><text x="530" y="124">medium</text></g>
    <g class="node node--ok"><rect x="380" y="162" width="300" height="56" rx="8" /><text x="530" y="190">small</text></g>
  </svg>
  <figcaption>Both shapes make feedback slow, flaky and hard to debug</figcaption>
</figure>

| Shape | What happened | Symptom | Fix |
|---|---|---|---|
| **Ice-cream cone** | The team tests through the UI or by hand because the code was never made testable | slow, flaky pipeline; "QA is a bottleneck" | make code testable (see the Test doubles section), push checks down into narrow tests, keep a few journeys at the top |
| **Hourglass** | Unit tests exist and so do end-to-end tests, but modules were never tested together | an end-to-end failure that could be one bug in any of ten components | add medium tests at the seams between components, with real databases and queues |
| **Pyramid inverted by accident** | each bug was "fixed" by adding an end-to-end test | the top layer grows every sprint | when a bug is found at the top, add the narrowest test that would have caught it |

> **Note:** some teams argue for a "testing trophy" or "honeycomb" with a fat middle layer, especially for services where most bugs are in the wiring between components. The arguments are about *where* the cheap, precise, realistic tests are for your system. The principle underneath, to push each check down to the cheapest layer that can find the bug, is the same.

## Run the layers in order in CI

The layers map to pipeline stages: cheapest first, and stop early.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="A pipeline of four stages: lint and small tests on every push; medium tests after they pass; large tests before merge or release; production checks after deploy. A note says that any failing stage stops the pipeline.">
    <defs><marker id="pyr2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H201" marker-end="url(#pyr2-head)" />
    <path class="edge" d="M381 40H401" marker-end="url(#pyr2-head)" />
    <path class="edge" d="M581 40H601" marker-end="url(#pyr2-head)" />
    <g class="node node--ok"><rect x="1" y="15" width="180" height="50" rx="8" /><text x="91" y="40">small tests</text></g>
    <g class="node node--proc"><rect x="201" y="15" width="180" height="50" rx="8" /><text x="291" y="40">medium tests</text></g>
    <g class="node node--call"><rect x="401" y="15" width="180" height="50" rx="8" /><text x="491" y="40">large tests</text></g>
    <g class="node node--muted"><rect x="601" y="15" width="158" height="50" rx="8" /><text x="680" y="40">prod checks</text></g>
    <text class="edge-label" x="91" y="100">every push</text>
    <text class="edge-label" x="291" y="100">every push</text>
    <text class="edge-label" x="491" y="100">merge, release</text>
    <text class="edge-label" x="680" y="100">after deploy</text>
    <text class="edge-label" x="381" y="132">any red stage stops the pipeline</text>
  </svg>
  <figcaption>Cheap checks gate expensive ones: a typo should never reach the end-to-end suite</figcaption>
</figure>

Running everything for every change is affordable for small tests, often for medium ones, rarely for large ones. Large tests usually run on merge to the main branch, on a schedule, or against a release candidate; the Larger tests and CI at scale sections show how.

> **Key idea:** put most checks in cheap, small, narrow tests and a few in realistic, expensive ones; a top-heavy or hollow suite is slow and hard to debug.
