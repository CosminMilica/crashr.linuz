---
title: "Feature flags"
order: 4
level: version-control
summary: "Merge unfinished work to trunk switched off, release it by turning it on, and learn the cost of every flag you add."
topics: ["feature flags", "dark launch", "trunk-based development"]
takeaways:
  - "A feature flag separates deploy from release: ship the code switched off, then turn it on with no new build."
  - "Flag kinds differ in lifetime: release flags die in weeks, ops kill switches live on purpose."
  - "Every flag doubles the states, so CI must test both on and off, and every flag needs a removal ticket."
  - "Check a flag in one place near the entry point, and make the default the old known behaviour if the flag service is down."
  - "Flags are not for breaking database or API changes; use expand and contract instead."
---

## Separate deploy from release

Trunk-based development has an obvious question: how do you merge a feature that takes three weeks? The answer is to merge it **in pieces, switched off**. A **feature flag** (feature toggle) is a runtime condition around new behaviour:

```python
if flags.enabled("new-checkout", user=user):
    return new_checkout(cart)
return old_checkout(cart)
```

The code is **deployed** with the next release; the feature is **released** when someone turns the flag on. Two decisions that used to be one are now separate, and the second one needs no new build.

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 164" role="img" aria-label="Life of a flag in five steps: merge the code with the flag off, deploy it, turn it on for one percent of users, turn it on for everyone, then remove the flag from the code. A return arrow from the one percent step back to the deployed step is labelled switching the flag off is the rollback.">
    <defs><marker id="ff-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H149" marker-end="url(#ff-head)" />
    <path class="edge" d="M271 40H299" marker-end="url(#ff-head)" />
    <path class="edge" d="M421 40H449" marker-end="url(#ff-head)" />
    <path class="edge" d="M571 40H599" marker-end="url(#ff-head)" />
    <path class="edge" d="M360 61V110H210V61" marker-end="url(#ff-head)" />
    <text class="edge-label" x="285" y="134">flag off = rollback</text>
    <g class="node node--muted"><rect x="1" y="20" width="120" height="40" rx="8" /><text x="61" y="40">merge: off</text></g>
    <g class="node node--proc"><rect x="151" y="20" width="120" height="40" rx="8" /><text x="211" y="40">deployed</text></g>
    <g class="node node--call"><rect x="301" y="20" width="120" height="40" rx="8" /><text x="361" y="40">1% on</text></g>
    <g class="node node--ok"><rect x="451" y="20" width="120" height="40" rx="8" /><text x="511" y="40">100% on</text></g>
    <g class="node node--muted"><rect x="601" y="20" width="118" height="40" rx="8" /><text x="660" y="40">remove flag</text></g>
  </svg>
  <figcaption>Merge early, release gradually, clean up at the end</figcaption>
</figure>

## What flags are for

| Kind | Purpose | Lifetime |
|---|---|---|
| **Release flag** | hide unfinished work on trunk | days to weeks; delete when done |
| **Rollout flag** | enable for 1%, then 10%, then everyone; see the Continuous delivery section | the rollout |
| **Experiment flag** | split users to compare behaviour (A/B) | the experiment |
| **Ops flag** | kill switch for a risky or expensive path | long-lived on purpose |
| **Permission flag** | features per plan or customer | as long as the product has plans |

A flag can come from a config file, an environment variable, a database row or a flag service (open-source such as Unleash or the OpenFeature standard API, or commercial ones). Start with the simplest thing that you can change without a deploy.

## The cost of a flag

Every flag doubles the states of the program at that point, and flags are easy to add and hard to remove.

- **Test both sides.** CI must run the tests with the flag on and off, or the "off" path rots.
- **Delete them.** Put the removal in the same ticket, with an owner and a date. A release flag that is fully on is dead code.
- **Keep them shallow.** Check a flag at one place, near the entry point, and not deep in shared helpers.
- **Know the current state.** Log which flags a request saw, so a bug report can be reproduced.
- **Fail safe.** If the flag service is down, the default must be the old, known behaviour.
- **Never put secrets in them,** and keep access to changing a production flag as controlled as a deploy.

> **Note:** flags are not for database or API breaking changes. For those, use the expand and contract pattern (add the new column, write both, backfill, switch reads, drop the old one), each step shipped on its own.

> **Key idea:** a feature flag lets unfinished work live on trunk without reaching users and makes release a switch instead of a build; keep that benefit by testing both states and deleting every flag when its job is done.
