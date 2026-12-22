---
title: "Kinds of change"
order: 1
level: designing-for-change
summary: "Why security work is mostly change work, the five kinds of security change, and the six traits every change should have."
topics: ["change management", "feature flags", "staged rollout"]
takeaways:
  - "Security is a moving target, so the only way to stay secure is to change the system often without breaking it."
  - "Changes come as incident reaction, new vulnerability, feature, posture improvement or external deadline, at very different paces."
  - "A good security change is incremental, documented, tested, isolated behind a flag, qualified and staged."
  - "With the flag off, behaviour must be exactly as before."
  - "\"Slow and steady\" is deliberate: a broken fix that causes an outage is worse than the problem it fixed."
---

## Security is a moving target

A system that is secure today is not secure forever. New vulnerabilities appear in libraries you use, attackers learn new tricks, users and regulators expect more, and your own product keeps changing. The only way to stay secure is to **change the system often, without breaking it**. That is why this section is about design: the cheaper a change is, the more of them you will actually make.

Security changes come in five flavours:

| Kind | Example | Usual pace |
|---|---|---|
| reaction to an incident | rotate every credential an attacker may have seen | hours to days |
| reaction to a new vulnerability | patch a library with a remote-code-execution bug | hours to weeks |
| product or feature change | add a new login method | normal release cycle |
| internal posture improvement | require phishing-resistant sign-in for staff | months |
| external demand | a law or a browser vendor sets a deadline | months to years |

Two kinds need extra care. If you ship a feature as **optional first, mandatory later**, you need real feedback from the early users and good measurements before the switch. If you **swap a dependency or a vendor**, check that the new one meets your security requirements, not only that it works.

## Six traits of a good change

A security change is still a change to production. It follows the same release rules as any other, and the rest of the section only varies the speed.

| Trait | What it means | In practice |
|---|---|---|
| incremental | as small and stand-alone as possible | no "while I am here" refactoring in the same change |
| documented | the how **and** the why are written down | requirements, who and what is in scope, lessons from the proof of concept, contacts, reasons for decisions |
| tested | unit tests, integration tests where possible, and a review | a second pair of eyes before it runs in production |
| isolated | behind a feature flag, so changes do not tie together | with the flag off, behaviour is exactly as before |
| qualified | goes through your normal stages before real traffic | dev, staging, then production |
| staged | gradual, with metrics that show before and after | a canary first, then wider |

<figure class="flow" style="--w: 724px">
  <svg viewBox="-2 -2 724 154" role="img" aria-label="A security change moves left to right through five steps: a small diff, tests and review, deployed with its flag off, a canary, and everyone. If the canary shows a regression, you flip the flag off again instead of rolling a new build.">
    <defs><marker id="kind-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M125 30H145" marker-end="url(#kind-head)" />
    <path class="edge" d="M270 30H290" marker-end="url(#kind-head)" />
    <path class="edge" d="M415 30H435" marker-end="url(#kind-head)" />
    <path class="edge" d="M560 30H580" marker-end="url(#kind-head)" />
    <path class="edge" d="M497 50V96" marker-end="url(#kind-head)" />
    <text class="edge-label" x="545" y="76">regression</text>
    <g class="node node--muted"><rect x="1" y="10" width="124" height="40" rx="8" /><text x="63" y="30">small diff</text></g>
    <g class="node node--proc"><rect x="146" y="10" width="124" height="40" rx="8" /><text x="208" y="30">test+review</text></g>
    <g class="node node--proc"><rect x="291" y="10" width="124" height="40" rx="8" /><text x="353" y="30">flag off</text></g>
    <g class="node node--call"><rect x="436" y="10" width="124" height="40" rx="8" /><text x="498" y="30">canary</text></g>
    <g class="node node--ok"><rect x="581" y="10" width="138" height="40" rx="8" /><text x="650" y="30">everyone</text></g>
    <g class="node node--muted"><rect x="397" y="98" width="200" height="40" rx="8" /><text x="497" y="118">flip flag off</text></g>
  </svg>
  <figcaption>The six traits as one path: a flag makes the escape hatch a one-line change</figcaption>
</figure>

> **Note:** "slow and steady" is a deliberate trade. A broken security fix that causes an outage or data loss is a bigger problem than the one you were fixing. The next modules show when it is right to go faster, and how to do so without dropping the safety net. For the mechanics of flags and staged rollouts see [Feature flags]({{ site.baseurl }}{% link _cicd/13-02-feature-flags.md %}) and [Rollout strategies]({{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}).

> **Key idea:** security is a stream of changes, not a state. Make every change small, documented, tested, flagged, qualified and staged, so that the emergency version of it is just the same path, run faster.
