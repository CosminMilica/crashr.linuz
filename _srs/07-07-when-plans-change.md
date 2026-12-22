---
title: "When plans change"
order: 7
level: designing-for-change
summary: "Why a rollout speeds up, slows down or slips, how to respond to each, and the Heartbleed story of a scope that grew overnight."
topics: ["Heartbleed", "embargo", "key rotation", "rollout plans"]
takeaways:
  - "When facts change, speed up by reordering, cutting attacker access meanwhile and shortening stages, not by dropping staging."
  - "When a change misbehaves, pause at the current stage, then roll back, debug and roll out again."
  - "Write a Plan B for common surprises: a broken embargo, a late vendor fix, an issue that barely touches you."
  - "Heartbleed lesson: expect the embargo to break, so prepare early and patch the most exposed systems first."
  - "Leaked memory could hold private keys, so practised rotation, continuous builds and a channel to users make surprises routine."
---

## Speeding up, slowing down

A plan is a best guess. Two things most often force a change of speed.

**Speed up** because the facts changed: a vulnerability is being exploited, or the embargo leaked. Be careful. A rushed rollout that breaks the system does not improve security or reliability. Instead of pushing everything faster, you can:

- reorder the rollout so the most exposed or valuable systems go first,
- cut the attacker's access in the meantime: rate limits, a blocked path, or taking one critical system offline,
- keep the staged process, only shorten the stages.

**Slow down** because the change misbehaves: error rates rise, or a stage fails. First try pausing the rollout at its current stage and look at what is different about the failing systems. If that does not help, **roll back**, debug, and roll out again. It is painful but safe. Plans can also slow for business reasons, such as a moved deadline or a delayed standard. (Legacy protocols have a way of staying alive: TLS 1.0 and 1.1 were formally deprecated in 2021, and some systems still speak them.)

## Plan B for common surprises

| What happens | Response |
|---|---|
| you cannot start when the embargo lifts | tell the vulnerability coordinators, ask whether others are in the same position and whether the date can move, and have user communications ready |
| the announcement leaks, or a public exploit appears | have a plan at each stage for "the embargo broke", and start patching at once |
| the issue barely touches you | patch what is affected, and slow the rest to a normal pace |
| a vendor has not shipped the fix, or the hardware is late | not much to do but wait: mitigate, monitor, and move your start date |
| the change causes errors | pause, roll back, debug, roll out again |

## Heartbleed (2014)

<figure class="flow" style="--w: 620px">
  <svg viewBox="0 0 620 340" role="img" aria-label="A vertical timeline of Heartbleed. December 2011: the heartbeat feature is added to OpenSSL with the bug. April 2014: the bug is found and reported, and a fix is prepared. Before disclosure: a few TLS-terminating edge systems are patched quietly. Disclosure day: a named website makes the embargo moot. Days later: exploits appear, scanning finds more vulnerable systems and teams are notified. After that: private keys that may have leaked are rotated.">
    <defs><marker id="hb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M375 42 V60" marker-end="url(#hb-head)" />
    <path class="edge" d="M375 100 V118" marker-end="url(#hb-head)" />
    <path class="edge" d="M375 158 V176" marker-end="url(#hb-head)" />
    <path class="edge" d="M375 216 V234" marker-end="url(#hb-head)" />
    <path class="edge" d="M375 274 V292" marker-end="url(#hb-head)" />
    <text class="edge-label" x="72" y="27">Dec 2011</text>
    <g class="node node--muted"><rect x="150" y="4" width="450" height="38" rx="8" /><text x="375" y="23">buggy heartbeat code committed</text></g>
    <text class="edge-label" x="72" y="85">Apr 2014</text>
    <g class="node node--proc"><rect x="150" y="62" width="450" height="38" rx="8" /><text x="375" y="81">found, reported, fix prepared</text></g>
    <text class="edge-label" x="72" y="143">pre-disclosure</text>
    <g class="node node--proc"><rect x="150" y="120" width="450" height="38" rx="8" /><text x="375" y="139">few TLS edge systems patched quietly</text></g>
    <text class="edge-label" x="72" y="201">disclosure day</text>
    <g class="node node--call"><rect x="150" y="178" width="450" height="38" rx="8" /><text x="375" y="197">public name and site: embargo moot</text></g>
    <text class="edge-label" x="72" y="259">days later</text>
    <g class="node node--call"><rect x="150" y="236" width="450" height="38" rx="8" /><text x="375" y="255">exploits out; scan, notify, track teams</text></g>
    <text class="edge-label" x="72" y="317">after that</text>
    <g class="node node--ok"><rect x="150" y="294" width="450" height="38" rx="8" /><text x="375" y="313">rotate keys that may have leaked</text></g>
  </svg>
  <figcaption>The scope grew in three steps: from a few edge systems, to everything that used the library, to every key it might have exposed</figcaption>
</figure>

A missing bounds check in the heartbeat feature of OpenSSL let a client or server read up to 64 KB of the other side's memory per request. It was added in 2011 and found in April 2014 by a Google engineer and, separately, a security company, who both reported it to the OpenSSL project. A fix was prepared and a quiet disclosure planned. Google's infrastructure teams, with early access to the patch, secured a few key edge systems that terminate TLS. Then the company that found the bug announced it publicly with a logo and a website, and the story exploded.

Now every team with anything that used OpenSSL had to patch at once, working exploits appeared in common tools within a short time, and there was a second job: leaked memory might include **private keys**, so keys had to be replaced as well, and that work had to be tracked service by service.

| Lesson | In practice |
|---|---|
| expect the embargo to break | do the preparation early: get the patch, test it, and patch the most exposed systems even if the wider organization cannot yet be told |
| be ready for rapid deployment | continuous builds, so you can recompile any time, and canaries to validate safely |
| rotate keys and secrets regularly | a practised rotation turns "replace every key" from a heroic effort into a routine |
| have a channel to your users | internal and external, so you can send updates when a change fails or surprises |

> **Note:** Log4Shell in 2021 rhymed with this: the hardest part was finding every place the library hid, and then the fixes came in several rounds. The cure is the same each time: know what you run, rebuild fast, and keep your keys and secrets easy to replace.

> **Key idea:** plans change under you, so write the "what if" into the plan: what to do if the embargo breaks, a patch fails or the scope grows. Rehearsed rotation, continuous builds and a way to reach everybody make surprises routine.
