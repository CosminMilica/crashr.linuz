---
title: "Faster is safer"
order: 1
level: delivery
summary: "Why small, frequent releases carry less risk than big rare ones, and the difference between continuous integration, delivery and deployment."
topics: ["continuous delivery", "continuous deployment", "small batches"]
takeaways:
  - "Rare releases grow bigger and riskier, which makes them costlier and rarer: a loop to break."
  - "Small frequent releases give a failure few suspects, a small fix and a cheap rollback."
  - "CI builds and tests; delivery means a human clicks go; deployment means the pipeline decides."
  - "Delivery is about being able to ship at any time, not about how often you do."
  - "The pipeline is the only way to production, every green build is a candidate, and you release one that passed."
---

## The release that grows

Continuous integration (the CI basics section) answers "does this change work with the rest?". **Continuous delivery** answers the next question: "can we ship what we have, safely, whenever we choose?". The rest of this section is about that second question.

Teams that fear releases fall into a loop. The release is expensive (manual tests, a checklist, a weekend), so they do it less often. That puts more changes into each release, which makes it riskier, which calls for more testing, which makes it more expensive.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 200" role="img" aria-label="A loop of four boxes in amber: costly release, release rarely, big batches, more risk, with an arrow from the last back to the first. Below the loop a teal box reads: break it by making each release cheap.">
    <defs><marker id="fs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M160 42H198" marker-end="url(#fs-head)" />
    <path class="edge" d="M360 42H398" marker-end="url(#fs-head)" />
    <path class="edge" d="M560 42H598" marker-end="url(#fs-head)" />
    <path class="edge" d="M680 64V100H80V66" marker-end="url(#fs-head)" />
    <text class="edge-label" x="380" y="92">more testing, more checklists, more fear</text>
    <g class="node node--call"><rect x="0" y="20" width="160" height="44" rx="8" /><text x="80" y="42">costly release</text></g>
    <g class="node node--call"><rect x="200" y="20" width="160" height="44" rx="8" /><text x="280" y="42">release rarely</text></g>
    <g class="node node--call"><rect x="400" y="20" width="160" height="44" rx="8" /><text x="480" y="42">big batches</text></g>
    <g class="node node--call"><rect x="600" y="20" width="160" height="44" rx="8" /><text x="680" y="42">more risk</text></g>
    <g class="node node--ok"><rect x="150" y="132" width="460" height="44" rx="8" /><text x="380" y="154">break it: make every release cheap</text></g>
  </svg>
  <figcaption>The vicious circle of rare releases</figcaption>
</figure>

The way out is the opposite of the instinct: **release smaller batches more often**. When only a few changes ship at once, a failure has few suspects, the fix is small and the cost of an abandoned release is close to zero. This is the claim behind the phrase "faster is safer", and it holds only if the release is cheap, which means automated.

| Slow release | Frequent release |
|---|---|
| dozens of changes, any of them could be the cause | a handful of changes, the cause is nearly obvious |
| rollback undoes weeks of work | rollback undoes one small step |
| experts remember how it is done, until they leave | the process runs so often that it is written down and automated |
| a missed deadline means waiting weeks | a missed release means waiting for the next one, hours away |
| feedback from users arrives late | feedback arrives while the code is still fresh |

> **Note:** "Faster is safer" is not "ship without tests". Frequent releases need the testing and CI practices of the earlier sections. The claim is that a pipeline you run daily stays healthy, while one you run quarterly rots.

## Integration, delivery, deployment

The three terms are often mixed up. They are three stops on one line.

| Practice | What is automated | Who decides to go live |
|---|---|---|
| **Continuous integration** | build and test every change merged to the main branch | not applicable, nothing is released |
| **Continuous delivery** | everything up to a release-ready artifact that has passed all checks, plus the deploy step itself | a human, with one click or one command, when the business wants it |
| **Continuous deployment** | the same, plus the last step: every change that passes goes to production | nobody; the pipeline decides |

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 236" role="img" aria-label="Two pipelines in two rows. Continuous delivery: commit, build and test, staging, a human approval step in amber, production. Continuous deployment: commit, build and test, staging, automatic checks in teal, production. The only difference is the box between staging and production.">
    <defs><marker id="fs2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="380" y="14">continuous delivery</text>
    <path class="edge" d="M120 52H158" marker-end="url(#fs2-head)" />
    <path class="edge" d="M280 52H318" marker-end="url(#fs2-head)" />
    <path class="edge" d="M440 52H478" marker-end="url(#fs2-head)" />
    <path class="edge" d="M600 52H638" marker-end="url(#fs2-head)" />
    <g class="node node--muted"><rect x="0" y="30" width="120" height="44" rx="8" /><text x="60" y="52">commit</text></g>
    <g class="node node--proc"><rect x="160" y="30" width="120" height="44" rx="8" /><text x="220" y="52">build+test</text></g>
    <g class="node node--proc"><rect x="320" y="30" width="120" height="44" rx="8" /><text x="380" y="52">staging</text></g>
    <g class="node node--call"><rect x="480" y="30" width="120" height="44" rx="8" /><text x="540" y="52">approve</text></g>
    <g class="node node--ok"><rect x="640" y="30" width="120" height="44" rx="8" /><text x="700" y="52">production</text></g>
    <text class="edge-label" x="380" y="138">continuous deployment</text>
    <path class="edge" d="M120 176H158" marker-end="url(#fs2-head)" />
    <path class="edge" d="M280 176H318" marker-end="url(#fs2-head)" />
    <path class="edge" d="M440 176H478" marker-end="url(#fs2-head)" />
    <path class="edge" d="M600 176H638" marker-end="url(#fs2-head)" />
    <g class="node node--muted"><rect x="0" y="154" width="120" height="44" rx="8" /><text x="60" y="176">commit</text></g>
    <g class="node node--proc"><rect x="160" y="154" width="120" height="44" rx="8" /><text x="220" y="176">build+test</text></g>
    <g class="node node--proc"><rect x="320" y="154" width="120" height="44" rx="8" /><text x="380" y="176">staging</text></g>
    <g class="node node--ok"><rect x="480" y="154" width="120" height="44" rx="8" /><text x="540" y="176">checks</text></g>
    <g class="node node--ok"><rect x="640" y="154" width="120" height="44" rx="8" /><text x="700" y="176">production</text></g>
  </svg>
  <figcaption>One box separates delivery from deployment: a person or a check</figcaption>
</figure>

Delivery is the goal for most teams; deployment is a choice that suits web services with good tests and fast rollback. A mobile app, a firmware image or a system with a regulator may stop at delivery on purpose. What matters is that **you could ship at any time**. How often you actually do is a separate decision, made for your users: a team can be ready to release hourly and still publish weekly.

The names are used loosely. Some vendors write "CD" for either; when someone says it, ask whether a human approves the last step.

## Pipeline rules

A delivery pipeline is the written-down form of your release procedure. Four rules keep it honest.

| Rule | Why |
|---|---|
| **The pipeline is the only way to production** | a side door (a laptop deploy "just this once") makes the pipeline untrustworthy and the history incomplete |
| **Every build is a candidate** | each commit that passes becomes an artifact that could ship; you pick one, you do not rebuild one |
| **Push on green** | the version you release is one that already passed the full continuous test run, not a fresh checkout that might differ |
| **Keep it fast** | a slow pipeline tempts people to skip it; emergencies are when you need it most, not when you bypass it |

Release at the revision of a build that passed, and run the same tests that gate the release in the continuous build. Then nothing new appears between "green" and "shipped".

> **Key idea:** Small, frequent, automated releases are safer than big rare ones, because the risk of a release grows with the number of changes in it. Continuous delivery means you can ship at any time; continuous deployment means you do, automatically.
