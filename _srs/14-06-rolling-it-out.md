---
title: "Rolling it out"
order: 6
level: deploying-code
summary: "Introduce deployment controls without causing outages: one step at a time, errors people can act on, one provenance and one policy per deploy, and a monitored breakglass."
topics: ["rollout", "error messages", "breakglass", "threat model review"]
takeaways:
  - "Deployment controls sit on every release path, so roll them out like a risky change, observably and in small steps."
  - "Take one part of the chain at a time so colleagues learn one new workflow, not five."
  - "A rejection must say what was checked, what was found and how to fix it."
  - "Carry provenance with the artifact so one artifact has one record, and keep one policy per deployment."
  - "Keep a breakglass that is rare, noisy, tested and reviewed, and record accepted leftover risks with an owner."
---

## The controls can cause the outage

Deployment controls sit in the path of every release. A bug in them can stop all deploys, or take down a service. They also change how people work. So roll them out the way you would roll out any risky change: carefully, observably and in small steps.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 124" role="img" aria-label="Four stages of introducing a deployment rule. First: record only, log what would be rejected. Second: warn the owner with a clear message. Third: enforce for one low-risk environment. Fourth: enforce everywhere, with a monitored breakglass.">
    <defs><marker id="ro-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 40H200" marker-end="url(#ro-head)" />
    <path class="edge" d="M371 40H400" marker-end="url(#ro-head)" />
    <path class="edge" d="M571 40H600" marker-end="url(#ro-head)" />
    <g class="node node--muted"><rect x="1" y="10" width="170" height="60" rx="8" /><text x="86" y="31">1. record</text><text x="86" y="53">log only</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="170" height="60" rx="8" /><text x="286" y="31">2. warn</text><text x="286" y="53">tell the owner</text></g>
    <g class="node node--call"><rect x="401" y="10" width="170" height="60" rx="8" /><text x="486" y="31">3. enforce</text><text x="486" y="53">one environment</text></g>
    <g class="node node--ok"><rect x="601" y="10" width="158" height="60" rx="8" /><text x="680" y="31">4. enforce</text><text x="680" y="53">everywhere</text></g>
    <text class="edge-label" x="380" y="105">one control at a time, each through these four stages</text>
  </svg>
  <figcaption>A rule that has been in log-only mode for a while tells you what enforcement would break before it breaks it</figcaption>
</figure>

## Take it one step at a time

You may need to script builds, add provenance, move configuration into version control and add enforcement. Doing all of it at once is how organisations end up with a stalled migration and unhappy engineers. Pick one part of the chain, get it solid, then move on. Each step also teaches colleagues one new workflow instead of five.

## Give actionable error messages

A rejection that says "does not meet policy" leaves the engineer stuck. A good one says what was checked, what was found and what to do:

```
DENIED registry.example.com/acme/shop@sha256:9f3a...
rule:    source-repository
found:   github.com/acme/shop-fork
allowed: github.com/acme/shop
fix:     rebuild from the allowed repository, or ask the policy owners
         to add the fork: <link to policy file>
```

Think about this *before* you pick the policy language. An expressive language lets people write rules that are impossible to explain when they fail. A small, restricted language gives clear messages. The Google team that wrote the original chapter dropped a flexible prototype for exactly this reason.

## One provenance, one policy

**Unambiguous provenance.** If provenance is stored in a database keyed by the artifact hash, the same hash can have many records: many builds produce the same output, and an empty file shows the extreme case. The policy engine then checks every record, can only say "none of the records passed", and gets slower the more there are. Uploading the record in the background adds another failure: the upload fails quietly and the deploy is refused for no visible reason.

Better: carry the provenance **with the artifact**. Attach it to the image in the registry as an attestation referenced by digest, or pass it as an annotation to the admission step. One artifact, one record, no join, no race.

**Unambiguous policy.** Ensure that one policy governs any deployment. If you want company-wide rules, add a meta-policy that checks each policy, as noted in the Deploy policy module.

## Keep a deployment breakglass

Sometimes the normal path is too slow: an engineer needs to point a frontend away from a failing backend now, and the reviewed change would take an hour. A **breakglass** path that bypasses the policy lets them fix the outage, and it also keeps people from inventing worse workarounds.

Its price: an attacker will try to use it. So:

- every use **raises an alarm** and is **reviewed quickly**;
- uses are **rare**, otherwise malicious use hides in the noise;
- it is **tested** and permitted only to a small group;
- after use, the change should be reflected in the repository, so state does not drift.

The Least privilege section covers breakglass design in general, and the Recovery section covers emergency access during recovery.

## Back to the threat list

Now the four threats left open by the basic controls have an answer:

| Threat | Control |
|---|---|
| old version with a known vulnerability deployed | policy requires a vulnerability scan or a build newer than N days |
| CI builds from any repository | provenance names the source repository; production checks it against an approved list |
| custom build script steals the signing key | the builder separates the sandbox from the signing identity |
| backdoored compiler or tool | hermetic builds pin the tool in reviewed source |

Rows left over after this are your accepted risk. Write them down, with an owner, rather than leaving them unlisted. Small organisations with little insider risk may stop after the basic controls; the advanced ones pay for themselves in large organisations and where the stakes are high.

> **Key idea:** introduce each control in log-only mode first, give every rejection a message that says how to fix it, keep one provenance and one policy per deployment, and keep a breakglass that is rare, noisy and audited.
