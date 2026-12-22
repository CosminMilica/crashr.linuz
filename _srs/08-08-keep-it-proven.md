---
title: "Keep it proven"
order: 8
level: resilience
summary: "Continuous validation: test that the resilience mechanisms still work, with fault injection, traffic mirroring, forced moves and rotation drills. Then where to start."
topics: ["continuous validation", "fault injection", "key rotation", "priorities"]
takeaways:
  - "Untested resilience is a guess; validation repeatedly confirms specific promises, like shedding low-priority work in 30 seconds."
  - "Check that actions crossing a compartment boundary really fail, recovery instructions work and low-dependency parts get real use."
  - "Inject latency and errors in steps, mirror traffic to the backup, split traffic, and abort first if a real fault coincides."
  - "Rotate keys as a drill: measure rotation latency and verify the old key no longer works."
  - "Start with cheap static controls (failure domains, blast radius), then HA copies, shedding, DoS defences, low-dependency last."
---

## Untested resilience is a guess

Layers, shedding switches, compartments and backups all erode: a new feature adds a dependency, a refactor skips a check, a backup drifts. The only proof is to run the system and watch it do what the design says. **Continuous validation** repeats those checks on a schedule, so that the result is evidence instead of hope.

It differs from other testing in a useful way. Unit, integration and load tests (see the CI/CD course on [The test pyramid]({{ site.baseurl }}{% link _cicd/06-03-test-pyramid.md %})) check code. Chaos engineering explores: "what happens if...?". Validation **confirms specific properties** you have promised, over and over: "if the database is slow, the API sheds low-priority work within 30 seconds".

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 174" role="img" aria-label="A loop in four steps. Discover a failure from bug reports, incidents, fuzzing, fault injection or expert judgment. Write a validator for it. Run all validators repeatedly and on a schedule. Retire a validator when the feature it checks is gone. The loop returns to discovery.">
    <defs><marker id="val-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M161 40H198" marker-end="url(#val-head)" />
    <path class="edge" d="M361 40H398" marker-end="url(#val-head)" />
    <path class="edge" d="M561 40H598" marker-end="url(#val-head)" />
    <path class="edge" d="M680 64V130H81V64" marker-end="url(#val-head)" />
    <text class="edge-label" x="380" y="122">new incident or change, new failure to find</text>
    <g class="node node--proc"><rect x="1" y="18" width="160" height="44" rx="8" /><text x="81" y="40">discover</text></g>
    <g class="node node--proc"><rect x="200" y="18" width="160" height="44" rx="8" /><text x="280" y="40">write check</text></g>
    <g class="node node--ok"><rect x="400" y="18" width="160" height="44" rx="8" /><text x="480" y="40">run often</text></g>
    <g class="node node--muted"><rect x="600" y="18" width="159" height="44" rx="8" /><text x="680" y="40">retire</text></g>
  </svg>
  <figcaption>Validators are themselves monitored; a validator that silently stopped running is worse than none</figcaption>
</figure>

Good sources of new failures to check: user and employee bug reports, **real incidents** (the best evidence of what your system does), fuzzing, fault injection, and the judgment of the people who run it. Schedule checks that could disturb one another at different times, and audit the automation too, because broken or hijacked validation gives a false feeling of safety.

## What to validate

A whole production system is risky to test and costly; a small replica often gives most of the insight that single-component tests cannot. Examples of questions:

- How do callers react to a backend that is slow, or unreachable?
- What happens in a resource shortage, and can you get emergency quota?
- Do actions that cross a compartment boundary (role, location, time) really **fail**? Watch the logs, and treat any unexpected success as a finding.
- Do the other design goals hold: least privilege, understandability, recovery? Recovery matters most, since it needs humans: check that instructions are readable and the different workflows work together.
- Does the code and config have known vulnerabilities, and what does an outside penetration test find that developers did not think of?
- Do the low-dependency parts work? They are the last fallback, so they deserve extra care, including a human practising their use.

## Validation in practice

| Method | How | Watch out for |
|---|---|---|
| **inject expected changes** | add latency or errors to a server in steps (small delay, bigger delay, full outage) and watch clients and backends at each step | stop at the first sign of surprise, and have a fast, reliable way to cancel; abort first, analyse later |
| **mirror traffic** | send a copy of real requests to the backup component, compare answers, alert above an expected difference; the caller still uses the main answer | needs control of the caller; proxies and service meshes can do the copying; expect some differences when data is older |
| **real users for low-dependency tools** | engineers on call use the emergency path as part of normal duty | mirrored traffic misses these, since features and protocols differ |
| **split traffic** | route part of the traffic to a different set of servers, or to a single failure domain, and compare monitoring against the others | works only when protocols match; a small domain needs little load to stress |
| **forced moves** | really move a batch workload out of a cluster to prove that its promise to free the space in X hours holds | a promise nobody ever tested is not an SLO; cost is mostly automated |
| **rotation drills** | rotate keys regularly, measure how long a full rotation takes and prove the old key no longer works | see below |

If an experiment coincides with a real fault, even one that looks unrelated, **abort first and evaluate later**.

### Key rotation as a drill

Rotation is easy on paper and brings outages in practice. Measure two things:

1. **Rotation latency**: time to finish one full cycle. You learn which services cannot reload a key, which do it slowly, and what delays it: freezes, rollbacks, serial rollouts across failure domains.
2. **Verified loss of access**: proof that the old key is useless. Best is trying to use it and watching it fail, then destroying it. If that is not possible, use a deny list (for example CRLs) and alert if an ACL still lists the old key's fingerprint.

Rotate even when nothing forces you to, so that a forced, compromise-driven rotation is routine. It also proves you could replace a weak algorithm: this is cryptographic agility.

## Where to begin

You will not do all of this at once. In order of cost against benefit:

| Order | Investment | Why |
|---|---|---|
| 1 | failure domains and blast radius controls | cheapest, mostly static, and it stays in place; it makes tightly coupled designs harder to create later |
| 2 | high-availability copies | cheap to try and to drop; shows what extra availability you could get |
| 3 | load shedding and throttling | when your scale or risk calls for active automation; it also cuts resource cost and speeds first response in a DoS |
| 4 | DoS defences | see the Denial of service section |
| 5 | low-dependency parts | expensive and rarely used; first time a cold start of everything your critical services depend on, then decide; add a process to keep them low dependency |

Resilience is hard to fund because its payoff is an absence of problems. Argue from the lasting effect of isolation, the readiness that rotation drills give, the cheap trial of a high-availability copy, and the incidents that degradation controls turn into non-events. Keep each mechanism validated, and never cut the validation to save money: it protects the value of everything else. When money or time runs short, first make the mechanisms you already have cheaper and better, then add new ones.

> **Key idea:** every resilience mechanism needs a repeatable test that proves it still works, including the backups, the rotation of keys and the people who use them. Start with the cheap, static controls (domains, blast radius) and add the costly ones as risk requires.
