---
title: "Feature flags"
order: 2
level: delivery
summary: "Separate deploying code from releasing a feature: flags, flag types, ramping up, kill switches and the debt that old flags leave behind."
topics: ["feature flags", "dark launch", "kill switch"]
takeaways:
  - "Deploy puts code in production; release lets users see it; a flag splits the two."
  - "Four kinds: release flag, kill switch, experiment flag, permission flag; the type sets its lifetime."
  - "New flags default to off, roll out gradually and are tested on both paths."
  - "Give every release flag an owner and an expiry, then delete the flag and the old path."
  - "Flags are not a security boundary and do not undo data changes; a kill switch beats any rollback."
---

## Deploy is not release

Two events hide inside the word "release":

- **Deploy**: new code is running in production.
- **Release**: users can see the new behaviour.

When both happen in the same moment, every unfinished feature blocks the release, and every release exposes every feature. A **feature flag** (feature toggle) splits them. The new code ships turned off, next to the old code path; later, you turn it on, for a few users first, without a new deploy.

```python
def checkout(cart, user):
    if flags.enabled("new-tax-engine", user=user):
        return tax_v2(cart)        # new path, off by default
    return tax_v1(cart)            # old path keeps working
```

This is what lets a team keep merging to the main branch every day (trunk-based development, see the Version control section) while a big feature takes weeks: the half-finished code is in production, but nobody can reach it.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 124" role="img" aria-label="Six boxes left to right. The first, in blue, is deploy with the flag off. Then four teal boxes: 1 percent of users, 10 percent, 50 percent, 100 percent. The last, in grey, is delete the flag. One bracket notes that only the first step needs a deploy.">
    <defs><marker id="ff-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 30H148" marker-end="url(#ff-head)" />
    <path class="edge" d="M268 30H286" marker-end="url(#ff-head)" />
    <path class="edge" d="M406 30H424" marker-end="url(#ff-head)" />
    <path class="edge" d="M544 30H562" marker-end="url(#ff-head)" />
    <path class="edge" d="M682 30H700" marker-end="url(#ff-head)" />
    <g class="node node--proc"><rect x="0" y="10" width="130" height="40" rx="8" /><text x="65" y="30">deploy dark</text></g>
    <g class="node node--ok"><rect x="150" y="10" width="118" height="40" rx="8" /><text x="209" y="30">1% users</text></g>
    <g class="node node--ok"><rect x="288" y="10" width="118" height="40" rx="8" /><text x="347" y="30">10%</text></g>
    <g class="node node--ok"><rect x="426" y="10" width="118" height="40" rx="8" /><text x="485" y="30">50%</text></g>
    <g class="node node--ok"><rect x="564" y="10" width="118" height="40" rx="8" /><text x="623" y="30">100%</text></g>
    <g class="node node--muted"><rect x="702" y="10" width="58" height="40" rx="8" /><text x="731" y="30">rm</text></g>
    <text class="edge-label" x="65" y="86">needs a deploy</text>
    <text class="edge-label" x="415" y="86">just a config change, no deploy, instantly reversible</text>
    <text class="edge-label" x="731" y="86">cleanup</text>
  </svg>
  <figcaption>The deploy happens once; the release is a dial</figcaption>
</figure>

## Kinds of flag

Not all flags are alike. Give each one a type and an owner, because the type decides how long it lives.

| Type | Purpose | Lifetime | Example |
|---|---|---|---|
| **Release flag** | hide unfinished work, ramp up a feature | days to weeks, then delete | `new-tax-engine` |
| **Kill switch** (ops flag) | turn off a costly or risky part during an incident | long, kept on purpose | `disable-recommendations` |
| **Experiment flag** | A/B test which variant is better | until the experiment ends | `checkout-button-colour` |
| **Permission flag** | features for a plan, region or beta group | long, it is product logic | `beta-dashboard` |

The kill switch is the most valuable flag in an incident: it is faster than any rollback (the next module compares the two). Add one around any new dependency or expensive code path before it launches.

## Rules for flags

| Rule | Why |
|---|---|
| **Default to off** in production for a new flag | the safe state is the old behaviour |
| **Roll the flag out gradually** | a flag flipped for 100% of users at once is a deploy without the safety; configuration changes need the same staged rollout as code |
| **Test both paths** | the old path breaks quietly while nobody uses it; run tests with the flag on and off |
| **Version the flag settings** | flag values are configuration: keep them in version control or a service with an audit log and review, so you can answer "who turned this on, and when?" |
| **Give every release flag an owner and an expiry** | an unowned flag is a landmine |
| **Delete the flag after the rollout** | remove the condition, the old path and the tests that cover it |

Where do the flags live? A small project can read an environment variable or a file. Larger ones use a flag service (LaunchDarkly, Unleash, Flagsmith, GrowthBook, or a cloud provider's own) that evaluates rules per user. OpenFeature is a vendor-neutral API for the evaluation side, so the application code does not tie you to one service.

> **Note:** Old flags cause real damage. The best-known case is Knight Capital in 2012: a flag name that had been used by an old feature was reused for a new one, one server out of eight still ran the old code, and the old behaviour woke up. The firm lost hundreds of millions of dollars in under an hour. Flags that are never cleaned up leave dead code that nobody remembers.

## What flags do not do

- They are **not a security boundary**. Code behind a flag is still in the binary, and in client apps it can be read. Do not hide secrets or unannounced features that must stay secret behind a flag alone.
- They **multiply states**. Two independent flags give four combinations; ten give a thousand. Keep flags independent and few, and do not nest them.
- They **do not undo data changes**. If the new path wrote data in a new shape, turning the flag off does not rewrite it. The next module covers this.
- For a client you ship (a mobile app), a flag is also the only lever you have after the user has installed the version, since you cannot redeploy their phone.

> **Key idea:** Ship code dark, then release by turning a flag up in steps. Flags make release a reversible dial instead of a deploy, but only while you keep them few, tested on both paths and deleted when the rollout ends.
