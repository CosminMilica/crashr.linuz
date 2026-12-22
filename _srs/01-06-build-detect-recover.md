---
title: "Build, detect, recover"
order: 6
level: intersection
summary: "From code to production, logs and crisis response to recovery: the habits that make security and reliability one lifecycle."
topics: ["canary", "logging", "incident response", "patch speed"]
takeaways:
  - "Security and reliability share one loop: prevent, detect, respond, recover, learn."
  - "Review, shared libraries, tests, canaries and reviewed-only deploys help both goals before production."
  - "Assume prevention fails: detection needs logs, but logs cost money, can break a service and must never hold secrets."
  - "Rehearse incidents with a chain of command, playbooks and game days; the 2014 code-hosting company lost its backups and closed."
  - "A fast patch path is both defence and hazard, so add staged pushes and a backstop against rolling back to a vulnerable version."
---

## One lifecycle

You cannot prevent everything, so security and reliability share one loop: prevent, detect, respond, recover, learn. Each step is a place where the two goals help each other, or collide.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 194" role="img" aria-label="Seven steps in a loop. Top row left to right: design, review and frameworks, testing, staged rollout. Bottom row right to left: logs and alerts, incident response, then recovery and patching, which loops back to design.">
    <defs><marker id="life-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 42H195" marker-end="url(#life-head)" />
    <path class="edge" d="M367 42H391" marker-end="url(#life-head)" />
    <path class="edge" d="M563 42H587" marker-end="url(#life-head)" />
    <path class="edge" d="M674 64V118" marker-end="url(#life-head)" />
    <path class="edge" d="M587 142H565" marker-end="url(#life-head)" />
    <path class="edge" d="M391 142H369" marker-end="url(#life-head)" />
    <path class="edge" d="M86 118V66" marker-end="url(#life-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="170" height="44" rx="8" /><text x="86" y="42">design</text></g>
    <g class="node node--proc"><rect x="197" y="20" width="170" height="44" rx="8" /><text x="282" y="42">review, frameworks</text></g>
    <g class="node node--proc"><rect x="393" y="20" width="170" height="44" rx="8" /><text x="478" y="42">testing</text></g>
    <g class="node node--proc"><rect x="589" y="20" width="170" height="44" rx="8" /><text x="674" y="42">staged rollout</text></g>
    <g class="node node--call"><rect x="589" y="120" width="170" height="44" rx="8" /><text x="674" y="142">logs, alerts</text></g>
    <g class="node node--call"><rect x="393" y="120" width="170" height="44" rx="8" /><text x="478" y="142">incident response</text></g>
    <g class="node node--ok"><rect x="1" y="120" width="368" height="44" rx="8" /><text x="185" y="142">recover and patch</text></g>
  </svg>
  <figcaption>The top row prevents problems, the bottom row copes with the ones that get through, and each recovery feeds back into design</figcaption>
</figure>

## Before production

| Step | Reliability benefit | Security benefit |
|---|---|---|
| Code review | spots logic errors and risky changes | spots vulnerabilities and malicious code |
| Shared frameworks and libraries | one tested way to retry, log, parse | removes whole classes of bug, such as injection |
| Tests: load, fuzzing, special crypto tests | behaviour under floods and odd inputs | finds crashes and leaks the design never intended |
| Canaries and slow rollouts | a bad build reaches few users | a bad or hostile build is caught early |
| Deploy only reviewed code | fewer untested pushes | an insider cannot push a malicious binary alone |

Later sections cover each in depth (Writing code, Testing code, Deploying code). For rollout mechanics see [Rollout strategies]({{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}).

## Logs: the foundation of detection

You must assume prevention will fail, and detection needs logs. More detail helps, with caveats:

- **Cost**: at scale, volume is expensive, and reading it is hard.
- **Reliability**: a logging change can itself take a service down.
- **Secrecy**: logs should not hold passwords, tokens or personal data, or they become the best thing to steal.

## Crisis response

In a crisis the clock may already have been running, people are tired, and information is thin. Security incidents add the tension between telling everyone who could help and keeping the circle small, sometimes for legal reasons. A single incident can end a business within hours: in 2014 an attacker took over a code-hosting company's admin tools and deleted its data and its backups, and the company closed. Ransomware gangs today go after backups first for the same reason.

What helps: a clear chain of command, checklists and playbooks, handovers between shifts, and regular exercises. One widely used model is the incident command structure from emergency services, adapted by many tech companies. Exercising the process on small incidents keeps emergency tools working, and drills such as game days and red-team exercises show weak spots before an enemy does. The Disaster planning and Crisis management sections cover these.

## Recovery: the speed trade-off

Fixing a security hole usually means pushing a patch, and a fast pipeline is both a defence and a hazard. In July 2024 a faulty content update from a security vendor crashed millions of Windows machines worldwide: the fast channel that delivered protection also delivered the failure.

| Push fast | Push slow |
|---|---|
| closes a known hole sooner | more time to find side effects |
| matters most when the flaw is public or severe | matters most when the patch touches critical paths |
| risk: new bugs, performance loss | risk: exploitation during the delay |

This is a risk and business decision, and sometimes the right answer is to accept some lost performance for a safe fix. What makes it manageable is a **reliable recovery mechanism**: a record of each machine's current and intended state, a way to push changes quickly in stages, and a backstop so nothing is ever rolled back to an old, vulnerable version. See the Recovery section.

> **Key idea:** security and reliability run on one lifecycle: prevent with review, tests and staged rollouts, detect with careful logs, respond with rehearsed roles, and recover with a pipeline that is both quick and safe. A patch path built for speed needs brakes, and one built for safety needs a way to go fast.
