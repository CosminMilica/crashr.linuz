---
title: "Easing fear"
order: 5
level: culture
summary: "Why people resist new controls, and how to introduce them: aligned incentives, canaries, dogfooding, opt-in first, progressive stringency and a breakglass safety net."
topics: ["incentives", "progressive stringency", "dogfooding", "breakglass"]
takeaways:
  - "Fear of lost productivity or control is the first obstacle, and the belief that security must create friction is a myth."
  - "Align incentives: measure the work, reward it in career ladders, and keep it visible in promotion packets."
  - "Make the change look safe and be safe with canaries, dogfooding, trusted testers and opt-in before mandatory."
  - "Progressive stringency starts mild, accepting weak justifications with teaching errors, and locks out only when metrics say so."
  - "Leave an audited breakglass path so people dare to lock the front door."
---

## Change meets fear

Sometimes your culture is not healthy yet, and you are not the CEO. You can still move it. Every engineer, SRE and security person shapes their own corner by how they introduce changes.

The first obstacle is usually fear. A new access check or process sounds like lost productivity, lost control, or a bigger outage risk, especially when deadlines are tight. The belief that security and reliability must create friction is a myth, in the authors' words: well-introduced controls can improve daily work. The rest of this module covers the tools for that. The next module covers usability and communication.

## Align incentives

Trust takes work to build and is easy to lose. For people in different roles to cooperate, they must share one reward system.

- **Measure** with something visible: SLOs for reliability, threat models and remediation time for security.
- **Reward** the work in career ladders. If the engineers who prevent outages are never promoted, everyone learns what to skip. Write expectations as themes ("every engineer can add monitoring or a security test to what they build"), not as a checklist.
- Keep security and reliability work visible in reviews and promotion packets, next to feature delivery.

Without this, aiming the project at the company's goals while leaving each person's incentives untouched produces an unfriendly culture: the people doing the protective work never advance.

## Lower the perceived risk of the change itself

People resist a change that looks dangerous. Make it look safe, and be safe, with the same techniques you use for any release:

| Technique | How it reduces fear |
|---|---|
| canaries and staged rollout | a bad change hits a small group first; when every change is staged, care becomes expected |
| dogfood | you adopt the strict control yourself first, in your own team |
| trusted testers | stakeholders see it early, raise concerns, and see them used (explain what you decided not to change, too) |
| opt in before mandatory | teams adopt on their own schedule before a deadline |
| progressive stringency | start with a mild control, tighten only when the data says it works |

<figure class="flow" style="--w: 766px">
  <svg viewBox="-2 -2 766 174" role="img" aria-label="A ladder of five stages for a new control: dogfood in your own team, trusted testers, opt in, warn only, and enforce. A wide band underneath shows that a breakglass bypass stays available, loud and audited, at every stage, with a dashed arrow from the enforce stage.">
    <defs><marker id="cul5-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M133 32H155" marker-end="url(#cul5-head)" />
    <path class="edge" d="M289 32H311" marker-end="url(#cul5-head)" />
    <path class="edge" d="M445 32H467" marker-end="url(#cul5-head)" />
    <path class="edge" d="M601 32H623" marker-end="url(#cul5-head)" />
    <path class="edge" d="M691 54V98" stroke-dasharray="6 5" marker-end="url(#cul5-head)" />
    <text class="edge-label" x="610" y="86">escape hatch</text>
    <g class="node node--proc"><rect x="1" y="10" width="132" height="44" rx="8" /><text x="67" y="32">dogfood</text></g>
    <g class="node node--proc"><rect x="157" y="10" width="132" height="44" rx="8" /><text x="223" y="32">testers</text></g>
    <g class="node node--proc"><rect x="313" y="10" width="132" height="44" rx="8" /><text x="379" y="32">opt in</text></g>
    <g class="node node--call"><rect x="469" y="10" width="132" height="44" rx="8" /><text x="535" y="32">warn only</text></g>
    <g class="node node--ok"><rect x="625" y="10" width="132" height="44" rx="8" /><text x="691" y="32">enforce</text></g>
    <g class="node node--muted"><rect x="1" y="100" width="756" height="44" rx="8" /><text x="379" y="122">breakglass: bypass stays possible, loud and audited</text></g>
  </svg>
  <figcaption>Roll a new control up a ladder; at the top, enforcement is backed by a safety net</figcaption>
</figure>

## Progressive stringency, by example

Say you want every access to sensitive data to carry a written justification, with lockouts for bad ones. Do it in steps:

1. The developers integrate the justification library, but end users may still skip the field.
2. Justification becomes required, but bad ones are accepted. The system gives a clear error message that teaches what a good one looks like.
3. When the metrics show most justifications are correct, switch on the lockout.

The same ladder fits a move to passkeys or hardware keys for sign-in: pilot with the security team, make it opt-in, show who has not enrolled on a dashboard, then require it. A newer example is to turn on a CI policy as warn-only before it blocks merges; see [Rollout strategies]({{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}) for the mechanics of staged change.

## Make safety nets the norm

When you remove an old tool that people trust (for example, everyone's root shell on production, replaced by a guarded proxy), the first question is "what if I need it and cannot get in?". Answer with a **breakglass** path: a bypass that is documented, available, noisy and reviewed afterward. It is a last resort, not a shortcut. A team that knows the door is there is much more willing to lock the front one. The Least privilege section covers how to design it, and the Deploying code section covers a deployment breakglass.

> **Key idea:** people resist change out of fear; reduce it by aligning incentives, rolling controls out by canary, dogfood and opt-in, tightening step by step, and leaving an audited breakglass behind.
