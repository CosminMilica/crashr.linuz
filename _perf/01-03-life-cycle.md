---
title: "Life cycle"
order: 3
level: introduction
summary: "The eleven performance activities, from setting goals for a new product to analyzing production incidents."
topics: ["benchmarking", "canary", "capacity planning"]
takeaways:
  - "Performance work has eleven activities, from setting objectives to incident review and tool development."
  - "A problem found in steps 6 to 9 (production) means the earlier steps missed it."
  - "Start before you pick hardware or write code; late fixes are harder to undo."
  - "Canary testing and blue-green deployment make production testing cheap, but you only learn it is slow, not how fast it could be."
---

## Eleven activities

Performance work runs through the whole life of a product. In an ideal project, these activities happen in this order:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 300" role="img" aria-label="Activities 1 to 5 happen while building the product: objectives and model, testing prototypes, analysis in test, non-regression testing and benchmarking releases. Activity 6, proof of concept, happens at launch. Activities 7 to 11 happen in production: tuning, monitoring, analyzing issues, incident reviews and building tools. The later a design problem is found, the more it costs to fix.">
    <defs><marker id="cycle-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="121" y="16">build</text>
    <text class="edge-label" x="380" y="16">launch</text>
    <text class="edge-label" x="639" y="16">production</text>
    <path class="edge" d="M243 135H278" marker-end="url(#cycle-head)" />
    <path class="edge" d="M482 135H517" marker-end="url(#cycle-head)" />
    <g class="node node--proc"><rect x="1" y="30" width="240" height="34" rx="8" /><text x="121" y="47">1 objectives, model</text></g>
    <g class="node node--proc"><rect x="1" y="74" width="240" height="34" rx="8" /><text x="121" y="91">2 test prototypes</text></g>
    <g class="node node--proc"><rect x="1" y="118" width="240" height="34" rx="8" /><text x="121" y="135">3 analyze in test</text></g>
    <g class="node node--proc"><rect x="1" y="162" width="240" height="34" rx="8" /><text x="121" y="179">4 non-regression</text></g>
    <g class="node node--proc"><rect x="1" y="206" width="240" height="34" rx="8" /><text x="121" y="223">5 benchmark release</text></g>
    <g class="node node--ok"><rect x="280" y="118" width="200" height="34" rx="8" /><text x="380" y="135">6 proof of concept</text></g>
    <g class="node node--call"><rect x="519" y="30" width="240" height="34" rx="8" /><text x="639" y="47">7 tune</text></g>
    <g class="node node--call"><rect x="519" y="74" width="240" height="34" rx="8" /><text x="639" y="91">8 monitor</text></g>
    <g class="node node--call"><rect x="519" y="118" width="240" height="34" rx="8" /><text x="639" y="135">9 analyze issues</text></g>
    <g class="node node--call"><rect x="519" y="162" width="240" height="34" rx="8" /><text x="639" y="179">10 incident review</text></g>
    <g class="node node--call"><rect x="519" y="206" width="240" height="34" rx="8" /><text x="639" y="223">11 build tools</text></g>
    <path class="edge" d="M10 262H748" marker-end="url(#cycle-head)" />
    <text class="edge-label" x="380" y="288">the later a design problem is found, the more it costs to fix</text>
  </svg>
  <figcaption>Steps 1 to 5 build the product, 6 launches it, 7 to 11 keep it healthy</figcaption>
</figure>

| # | Activity | In short |
|---|---|---|
| 1 | Objectives and modeling | set targets and predict performance before anything is built |
| 2 | Characterize prototypes | measure early software and hardware |
| 3 | Analysis in test | find problems in a test environment |
| 4 | Non-regression testing | check that a new version is not slower than the last one |
| 5 | Benchmark releases | measure each release |
| 6 | Proof of concept | test in the real target environment |
| 7 | Tuning | adjust settings in production |
| 8 | Monitoring | watch production all the time |
| 9 | Analyzing issues | find the cause of a production problem |
| 10 | Incident review | after an incident: what happened, how was it found, how to avoid it next time |
| 11 | Tool development | build tools that make production analysis easier |

If a problem shows up in steps 6 to 9, the earlier steps missed it.

## Start early

Performance work should start before you pick hardware or write code: set objectives and build a model. Many teams skip this and only look at performance when something breaks. That gets expensive, because each step makes it harder to undo an architecture decision made earlier.

## Testing in production

The cloud makes it easy to jump straight to step 6:

| Technique | How it works |
|---|---|
| **Canary testing** | run the new version on one instance that gets a small share of real traffic |
| **Blue-green deployment** | move traffic step by step to a new pool of instances, keep the old pool ready to take it back |

Because rollback is cheap, many teams ship without any earlier performance analysis. That is safe, but you only learn that something is slow, not how fast it could be. When time allows, do the earlier steps too.

## Capacity planning

**Capacity planning** spans several activities:

- **During design:** measure how many resources the software needs, to check the design can meet the target load.
- **After launch:** watch resource usage to predict when you will run out, before it happens.

> **Key idea:** performance work belongs to every stage, from objectives before the first line of code to incident reviews in production. Problems found late cost the most to fix.
