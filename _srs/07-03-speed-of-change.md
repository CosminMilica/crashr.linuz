---
title: "Speed of change"
order: 3
level: designing-for-change
summary: "What decides how fast a security change should go: severity, dependencies, sensitivity and deadline, plus embargoes and the three time horizons."
topics: ["severity", "embargo", "deadlines", "rollout speed"]
takeaways:
  - "Four dials set the speed: severity, dependencies, sensitivity and deadline."
  - "The clock is really ticking only when a flaw is critical, actively exploited and applicable to you."
  - "Accelerated timelines break more things, so go only as fast as the risk requires, and make critical patches shippable alone."
  - "Under an embargo, wait for the announcement and use the quiet time to prepare, and always plan for the embargo breaking."
  - "Plan for the long tail of forgotten servers and vendor appliances from the start."
---

## Four dials

There is no formula for "how fast". The same change takes a day in one organization and a quarter in another. Four factors move the dial:

| Factor | Question to ask | Pushes toward |
|---|---|---|
| severity | is it critical, **actively exploited** and **applicable to us**? Only when all three are true is the clock really ticking | fast |
| dependencies | do other teams, a vendor patch, or client upgrades have to come first? | slower, in a given order |
| sensitivity | is it urgent, or an improvement that can wait? Is this a freeze period such as a big sales event? | slower, or later |
| deadline | is there a hard date: a compliance date, a contract, an end of support, an embargo lifting? | fixed |

Speed has a price. Accelerated timelines are disruptive and break things more often, so go fast only as far as the risk requires. If you can, make it possible to apply a critical patch **on its own**, so you can rush it without dragging along every other rollout that is half done.

## Embargoes

Some vulnerabilities are known to a small group before the public hears of them. The reporter, the maintainers and a few big vendors agree on a date, the **embargo**, before which nobody may discuss the issue or ship a patch that reveals it.

- If you are told under embargo and a patch would break it, you must wait for the announcement and patch with everyone else. Use the quiet time to prepare: test the fix, line up the rollout, draft the communications.
- If you take part in agreeing the date, pick one that suits the way most organizations roll out. A date early in the working week works better than a Friday.
- Always have a plan for the embargo breaking: a leak, a public exploit or exploitation in the wild moves the date to now. The Heartbleed story in the last module of this section shows how that goes.

## Three horizons

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="A time axis with three horizons. Short term, hours to days, is a zero-day patch: go faster but stay staged. Medium term, weeks to months, is a posture improvement: go group by group. Long term, years, is an external demand such as a regulation or an ecosystem shift: measure for years and keep leadership support.">
    <defs><marker id="spd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M1 24H730" marker-end="url(#spd-head)" />
    <text class="edge-label" x="700" y="10">time</text>
    <g class="node node--call"><rect x="1" y="50" width="200" height="86" rx="8" /><text x="101" y="70">short term</text><text x="101" y="94">hours to days</text><text x="101" y="118">zero-day</text></g>
    <g class="node node--proc"><rect x="215" y="50" width="280" height="86" rx="8" /><text x="355" y="70">medium term</text><text x="355" y="94">weeks to months</text><text x="355" y="118">posture upgrade</text></g>
    <g class="node node--ok"><rect x="509" y="50" width="230" height="86" rx="8" /><text x="624" y="70">long term</text><text x="624" y="94">years</text><text x="624" y="118">external demand</text></g>
    <g class="node node--muted"><rect x="1" y="158" width="200" height="40" rx="8" /><text x="101" y="178">faster, still staged</text></g>
    <g class="node node--muted"><rect x="215" y="158" width="280" height="40" rx="8" /><text x="355" y="178">group by group</text></g>
    <g class="node node--muted"><rect x="509" y="158" width="230" height="40" rx="8" /><text x="624" y="178">measure for years</text></g>
  </svg>
  <figcaption>The next four modules take one horizon each; the habits from the first module stay the same</figcaption>
</figure>

Even when one team can finish quickly, an organization has a **long tail**: forgotten servers, vendor appliances, teams with other priorities. Plan for the tail from the start, not as a surprise at the end.

> **Note:** the vendor you depend on sets a floor on your speed. If the patched operating-system package or the replacement hardware is not available yet, there is nothing to rush. Spend the time on mitigations, monitoring and communications instead.

> **Key idea:** pick the speed from severity, dependencies, sensitivity and deadline, not from how loud the news is. Faster means less validation time, never no validation, and every change has a long tail to plan for.
