---
title: "Emergent properties"
order: 1
level: design-tradeoffs
summary: "Why a feature has a code path and a test, while reliability and security have neither: they emerge from how the whole system and its workflow are designed."
topics: ["requirements", "emergent properties", "nonfunctional"]
takeaways:
  - "Feature requirements say what users can do; nonfunctional ones say how the system behaves while doing it."
  - "A feature has a code path and a test; reliability and security have neither, and there is no high-reliability flag."
  - "Reliability emerges from how the service is split, how it depends on others, how it is tested and whether you can detect failure."
  - "Security emerges from how parts are cut and trusted, the platforms you build on, reviews in the workflow and audit logs."
  - "Decomposition, testing and monitoring feed both lists, and a tangled design needs redesign, not more testing."
---

## Two kinds of requirements

When you design a product you collect two kinds of requirements. **Functional** (feature) requirements say what a user can do: "a signed-in user can edit their profile". **Nonfunctional** requirements say how the system behaves while it does it: who may see the data, how fast it answers, what happens at ten times the load.

| | Feature requirement | Nonfunctional requirement |
|---|---|---|
| Example | edit profile | p99 latency under 300 ms; support staff never see card numbers |
| Where it lives in the code | a handler, a form, a table | nowhere in particular |
| How you test it | an end-to-end test of the user story | load tests, reviews, drills, monitoring |
| Who notices a miss | the user, at once | everyone, later, usually in an incident |

A few feature requirements are **critical**: without them you have no product. Separate those from the nice-to-haves, because the trade-offs later in this section are fought over exactly that line.

## A feature has a code path, a property does not

For a feature the chain is short: requirement, code, test. There is no `--enable-high-reliability-mode` flag and no "security module" to switch on. Reliability and security are **emergent properties**: they appear from the way many parts fit together, and you can break them without touching a line that "implements" them.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 334" role="img" aria-label="Top row: a feature requirement leads to one handler and then to one test. Bottom: four design choices (how the system is split up, what it depends on, how it is tested and released, how it is monitored) all feed one result, reliability and security, with no single place in the code that implements it.">
    <defs><marker id="emer-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H291" marker-end="url(#emer-head)" />
    <path class="edge" d="M461 30H591" marker-end="url(#emer-head)" />
    <text class="edge-label" x="231" y="18">code</text>
    <text class="edge-label" x="526" y="18">check</text>
    <path class="edge" d="M241 130L470 208" marker-end="url(#emer-head)" />
    <path class="edge" d="M241 175L470 218" marker-end="url(#emer-head)" />
    <path class="edge" d="M241 220L470 230" marker-end="url(#emer-head)" />
    <path class="edge" d="M241 265L470 242" marker-end="url(#emer-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">user story</text></g>
    <g class="node node--proc"><rect x="291" y="10" width="170" height="40" rx="8" /><text x="376" y="30">one handler</text></g>
    <g class="node node--ok"><rect x="591" y="10" width="168" height="40" rx="8" /><text x="675" y="30">one test</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="240" height="40" rx="8" /><text x="121" y="130">how it is split up</text></g>
    <g class="node node--muted"><rect x="1" y="155" width="240" height="40" rx="8" /><text x="121" y="175">what it depends on</text></g>
    <g class="node node--muted"><rect x="1" y="200" width="240" height="40" rx="8" /><text x="121" y="220">how it ships</text></g>
    <g class="node node--muted"><rect x="1" y="245" width="240" height="40" rx="8" /><text x="121" y="265">how it is watched</text></g>
    <g class="node node--call"><rect x="470" y="190" width="288" height="70" rx="8" /><text x="614" y="214">reliability</text><text x="614" y="238">and security</text></g>
    <text class="edge-label" x="614" y="300">no single place in the code</text>
  </svg>
  <figcaption>A feature is one path from story to test. A property is the sum of many design choices</figcaption>
</figure>

### Where reliability comes from

- how the service is split into components, and how they talk (RPC, queues, event buses), route and shed load;
- how its availability depends on the availability of its dependencies, storage and platform;
- how it is validated: unit, end-to-end and load tests, production readiness reviews;
- whether metrics and logs let you detect and diagnose a failure.

### Where security comes from

- how the system is cut into parts and which parts trust which;
- the languages, platforms and frameworks you build on;
- how design reviews and security tests sit in the delivery workflow;
- whether audit logs and anomaly detection give responders something to work with.

Notice the overlap: decomposition, testing and monitoring feed both lists. That is why the two goals so often pull in the same direction, as the later modules show.

> **Note:** because these properties are decisions, not code, they are expensive to add late. A tangled web of dependencies and unclear interfaces gives lower availability and more security bugs, and no amount of testing or bug-fixing alone changes that. The design has to change.

For a more formal treatment of the two kinds, see the requirements standards (ISO/IEC/IEEE 29148). To see how attackers and failures exploit the structure, read [Failure models]({{ site.baseurl }}{% link _sec/07-03-failure-models.md %}) in the Security Engineering course.

> **Key idea:** features have a code path and a test; reliability and security are emergent from how the system is split, connected, tested and watched, so you have to design them in rather than add a module.
