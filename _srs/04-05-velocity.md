---
title: "Velocity"
order: 5
level: design-tradeoffs
summary: "Skipping security and reliability early buys a fast first demo and a slow everything else. What to invest in at the start, and why it stays cheap."
topics: ["velocity", "technical debt", "retrofit", "CI/CD"]
takeaways:
  - "Initial velocity is shipping version one; sustained velocity is changing it safely later, and shortcuts trade one for the other."
  - "Late security and reliability changes are made in a hurry on live systems, and late tests lock in today's buggy behaviour."
  - "The internet shows it: IP and TCP never checked senders, and HTTPS took a generation to become the norm."
  - "Agile only works on top of tests and continuous integration, which need up-front investment."
  - "Set up early: tests that need no manual qualification, a reliable pipeline, staged rollouts, feature flags and a safe framework."
---

## "We'll add it after we have customers"

Small teams often postpone security and scaling: "We'll do it after launch". The fear is that thinking about it delays the first release. That is true for the first release. The mistake is to confuse **initial velocity** (how fast you ship version one) with **sustained velocity** (how fast you can keep changing the product safely a year later).

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 270" role="img" aria-label="A chart of speed of delivery over time. The amber curve, ship now and fix later, starts fast and then falls as debt builds. The teal curve, invest early, starts a little slower and keeps rising. They cross after a few releases.">
    <path class="edge" d="M60 20V230H740" />
    <path class="edge" d="M60 230C130 130 200 70 300 70C400 70 480 150 740 205" style="stroke: var(--amber-500); stroke-width: 3" />
    <path class="edge" d="M60 230C150 205 230 160 340 120C460 80 600 60 740 55" style="stroke: var(--teal-400); stroke-width: 3" />
    <text class="edge-label" x="400" y="258">time and releases</text>
    <text class="edge-label" x="60" y="12" style="text-anchor: start">delivery speed</text>
    <text class="edge-label" x="300" y="45" style="fill: var(--amber-300)">ship now, fix later</text>
    <text class="edge-label" x="580" y="46" style="fill: var(--teal-200)">invest early</text>
  </svg>
  <figcaption>Illustrative shape, not measured data: the early shortcut wins a demo and loses the project</figcaption>
</figure>

Retrofitting is the reason. The invasive late changes that security and reliability need are risky in themselves: they are made in a hurry, on a live system, often during an incident, and they introduce new flaws. Tests added late tend to lock in today's buggy behaviour instead of the intended one.

## Lessons from the internet

Early network designers made survival of the network when nodes fail an explicit goal, and gave almost no thought to authenticating senders, since the early networks were closed and trusted. IP, UDP and TCP still have no way to check who sent a packet. Secure versions (HTTPS, IPsec, secured DNS) were added later, and adoption was slow for decades. HTTPS needed free automated certificates (Let's Encrypt, from 2015), browser warnings and years of work before it covered most page loads. A property that was not in the first design took a generation to arrive.

## Agile needs foundations too

Agile processes aim to cut the time from idea to deployment. They only work on top of tests and continuous integration, and those need up-front investment. Without them, "release" means copying files to hosts by hand: you get the first demo fast and are behind schedule by the third release, saddled with debt.

## What to set up early

| Investment | Gives you |
|---|---|
| unit and integration tests good enough that release needs no manual qualification | safe frequent releases |
| a CI/CD pipeline that is itself reliable | a trusted path to production |
| staged rollouts and rollbacks that you exercise often | bounded blast radius |
| decoupled code and configuration, for example feature flags | change without redeploying |
| a framework with secure-by-construction defaults | whole vulnerability classes avoided |

The cost is modest when the project is young and needs only a little effort per change to keep builds green. Late, it is a large project of its own. In a larger company you also amortize it across many teams by using the shared framework and pipelines, so a project's share is the commitment to follow them.

The pipeline itself is a dependency. A faulty content update from a security vendor in July 2024 crashed millions of Windows machines in hours, a reminder that fast delivery without staged rollout is also a reliability and a security risk. See [Why faster is safer]({{ site.baseurl }}{% link _cicd/13-01-faster-is-safer.md %}), [Feature flags]({{ site.baseurl }}{% link _cicd/13-02-feature-flags.md %}) and [Rollout strategies]({{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}) in the CI/CD course for the machinery.

The security part of this investment is small: pick a framework and workflow that defeat the relevant vulnerability classes, and follow its rules. In return, you have fewer outage and security fire drills, and launch reviews go smoothly. Culture carries it: the Culture section returns to how to make this the default in a team.

> **Key idea:** shortcuts buy initial velocity and spend sustained velocity; the early investments in tests, pipelines and safe frameworks are cheap when young and expensive to retrofit, and they pay back on every later release.
