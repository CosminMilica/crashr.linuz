---
title: "Fast, with a brake"
order: 2
level: recovery
summary: "Build the update path as fast as it may ever need to be, then limit its speed with policy, so the emergency push is just the normal push turned up."
topics: ["rollout speed", "rate limiting", "emergency push", "policy"]
takeaways:
  - "Do not keep a careful tool for daily work and a hurried one for emergencies; the rarely used one fails when you need it."
  - "Build the update mechanism as fast as you could ever need, and limit its speed with a separate policy."
  - "In an emergency, change the policy, not the tool, so the emergency path is the daily path you already trust."
  - "A small brake service hands the push tool a short-lived signed token and is the one place for audit logs."
  - "Make the release unit as small as the change unit: a package, a config key or a feature flag."
---

## Two speeds, one pipeline

In a crisis you want to change production quickly. In normal times you want to change it slowly, so that a bad change hurts few users. These two wishes fight, and many teams answer with two systems: a careful one for daily work and a hurried one for emergencies. That is a trap. The emergency system is rarely used, so it is rarely tested, and it fails when you need it.

The rule is:

1. Build the update mechanism so that it can go **as fast as you can imagine ever needing**.
2. Add a separate **policy** that limits how fast it actually goes.
3. In an emergency, change the policy, not the tool.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 224" role="img" aria-label="A change goes to a rate limiter, which holds the policy. The limiter issues a signed token to the push tool, which updates the fleet. The policy has a normal setting with slow waves and an emergency setting with maximum speed. Both settings feed the same limiter and the same path.">
    <defs><marker id="brake-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 50H168" marker-end="url(#brake-head)" />
    <path class="edge" d="M361 50H458" marker-end="url(#brake-head)" />
    <path class="edge" d="M591 50H638" marker-end="url(#brake-head)" />
    <path class="edge" d="M185 150L230 85" marker-end="url(#brake-head)" />
    <path class="edge" d="M400 150L320 85" marker-end="url(#brake-head)" />
    <text class="edge-label" x="410" y="38">token</text>
    <g class="node node--muted"><rect x="1" y="25" width="120" height="50" rx="8" /><text x="61" y="50">change</text></g>
    <g class="node node--call"><rect x="170" y="15" width="190" height="70" rx="8" /><text x="265" y="39">rate limiter</text><text x="265" y="61">(the policy)</text></g>
    <g class="node node--proc"><rect x="460" y="25" width="130" height="50" rx="8" /><text x="525" y="50">push tool</text></g>
    <g class="node node--ok"><rect x="640" y="25" width="98" height="50" rx="8" /><text x="689" y="50">fleet</text></g>
    <g class="node node--muted"><rect x="80" y="150" width="210" height="44" rx="8" /><text x="185" y="172">normal: slow waves</text></g>
    <g class="node node--call"><rect x="300" y="150" width="240" height="44" rx="8" /><text x="420" y="172">emergency: full speed</text></g>
  </svg>
  <figcaption>One path, one tool. Only the setting of the limiter differs between a calm Tuesday and an active exploit</figcaption>
</figure>

## Why separate the speed from the tool

- **Policy changes.** A young company ships monthly and never on weekends. Two years later it ships many times a day. If speed is baked into the tool, every policy change is a refactor.
- **Facts change mid-rollout.** You deploy a patch at a gentle pace, then learn the bug is being exploited. You want to speed up the rollout already running, not start a new process.
- **The emergency path is the daily path.** Because you push through it all the time, you know it works. Your energy goes to the real risks: bugs in the rushed change, and closing the hole the attacker used.
- **Smaller release units.** A fleet that can only take one monthly "golden image" cannot take a single urgent package fix. Make the unit of release as small as the unit of change (a package, a config key, a feature flag).

## A small, separate brake

Put the speed limit in its own simple service. It does one thing: it decides whether a change may proceed now, and it hands the push tool a **short-lived signed token** saying so. Keep it small enough to test thoroughly and to read in one sitting.

Benefits:

- every change passes one place, so it is also the place for **audit logs**;
- nobody is tempted to write a second, private rate limit in their own tool, and if you find one, it is a sign of unsafe design;
- an attacker (or a bug) that reaches the push tool alone still cannot push faster than the policy allows.

The cost is one more dependency in the rollout path. That is worth paying, because it makes the split between "doing the change" and "deciding how fast" explicit.

Today you meet this idea as progressive delivery: staged waves, automatic pauses on bad health signals, and a single rollout controller (tools such as Argo Rollouts and Flagger do this on Kubernetes). The CI/CD course covers the mechanics in [Rollout strategies]({{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}). What this section adds is the rule that the emergency setting of that same controller must be exercised often.

```yaml
# illustrative policy, not the schema of a real tool
rollout:
  normal:    { waves: [1%, 10%, 50%, 100%], pause_between: 1h, abort_on: error_rate }
  emergency: { waves: [10%, 100%],          pause_between: 5m, approval: two_people }
```

> **Note:** a fast path that nobody gates is not a recovery tool, it is a way to break everything quickly. The brake is part of the design, not an extra.

> **Key idea:** make the update system as fast as an emergency could demand, put the speed limit in a separate policy, and treat an emergency push as the normal push with the limit raised.
