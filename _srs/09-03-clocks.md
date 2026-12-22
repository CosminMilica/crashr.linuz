---
title: "Clocks"
order: 3
level: recovery
summary: "Why wall-clock time is hidden state that can break a recovery, and what to use instead: rates, epochs, version numbers and validity lists."
topics: ["wall-clock time", "epochs", "NTP", "certificates"]
takeaways:
  - "The time of day is an outside input; every place that reads the clock is a place where recovery can go wrong."
  - "Never switch off certificate validity checks to make a recovery proceed; that opens the door to every attacker."
  - "Replace \"valid until Friday\" with an epoch number that only ratchets forward, moved by your policy."
  - "Being able to freeze the epoch lets you debug without the world aging out under you."
  - "Guard the ratchet with a 64-bit counter and a hard-coded backstop rate, such as one step per second."
---

## Time is state you do not control

The time of day looks harmless. It is actually an input from outside your system, and it changes without anyone doing anything. A recovery often happens *later* than the moment the system last worked well, so every place that reads the clock is a place where recovery can go wrong.

| Time bug | What happens |
|---|---|
| a certificate expires | replaying old signed transactions fails, because the signer's certificate is now expired (validate against the original transaction date) |
| a date is hard-coded ("valid until 2038") | a time bomb for whoever inherits the code |
| a certificate is issued for 30 years so it is "not my problem" | the same bomb, with a longer fuse |
| time comes over unauthenticated NTP | anyone who controls the network can move your clock, making old certificates valid again, or good ones invalid |
| two systems disagree about the time | logs cannot be merged, databases that expect time to go forward refuse to recover |

> **Note:** the tempting fix, "turn off certificate validity checking so the recovery can proceed", is worse than the problem. A system that skips validation during an incident is open to every attacker who notices. See also the secure-time discussion in [Deadlock & time]({{ site.baseurl }}{% link _sec/07-02-deadlock-and-time.md %}).

## Replace the clock with something you control

| Instead of | Use | Who advances it |
|---|---|---|
| "valid until Friday" | a **version or epoch number** that only moves forward | your policy, on a push |
| "expires in 90 days" | a **validity list**: what is valid or revoked, pushed regularly | your revocation service |
| "wait 10 minutes" | a **rate** or an elapsed-time counter | the local monotonic clock |

An **epoch** is an integer all parts of the system agree on. A service announces the current one, and each component keeps a local copy that only ratchets up. Everything older than the current epoch is expired. The big win is that you can **stop the ratchet**. If something goes wrong you freeze the epoch, nothing "ages out", and you debug without the world changing under you.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="Four epoch numbers, 41 to 44, in a row, each arrow labelled plus one. Below the middle arrow a box says a backstop allows at most one advance per second. The ratchet only moves forward.">
    <defs><marker id="clock-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 42H199" marker-end="url(#clock-head)" />
    <path class="edge" d="M331 42H399" marker-end="url(#clock-head)" />
    <path class="edge" d="M531 42H599" marker-end="url(#clock-head)" />
    <path class="edge" d="M365 100V56" marker-end="url(#clock-head)" />
    <text class="edge-label" x="165" y="30">+1</text>
    <text class="edge-label" x="365" y="30">+1</text>
    <text class="edge-label" x="565" y="30">+1</text>
    <g class="node node--muted"><rect x="1" y="20" width="130" height="44" rx="8" /><text x="66" y="42">epoch 41</text></g>
    <g class="node node--muted"><rect x="201" y="20" width="130" height="44" rx="8" /><text x="266" y="42">epoch 42</text></g>
    <g class="node node--muted"><rect x="401" y="20" width="130" height="44" rx="8" /><text x="466" y="42">epoch 43</text></g>
    <g class="node node--ok"><rect x="601" y="20" width="130" height="44" rx="8" /><text x="666" y="42">epoch 44</text></g>
    <g class="node node--call"><rect x="165" y="102" width="400" height="44" rx="8" /><text x="365" y="124">backstop: max 1 advance per second</text></g>
  </svg>
  <figcaption>An epoch only moves forward, a policy decides when, and a hard-coded backstop limits how fast even a hostile caller can push it</figcaption>
</figure>

## Guard the ratchet itself

An attacker with brief control could advance the epoch to its maximum, or force an overflow, and cripple the system for good. Two defences:

- use a wide integer (64 bits is cheap on modern hardware);
- hard-code a **backstop rate limit**, for example at most one step per second. This is the one place where you fix the speed in code, against the rule of the previous module. It is acceptable because you cannot imagine a legitimate need to advance faster, and at one step per second a 64-bit counter lasts billions of years.

Also avoid skipping many values to "move fast": every skipped epoch uses up range.

## Time you still need

Some things are time-based on purpose: "everyone signs in again every day" is a reasonable control. Keep it, but make sure the repair path for the system does **not** depend on the clock.

Practical steps for late 2026:

- Sync time over an authenticated protocol. NTS (Network Time Security, RFC 8915, 2020) authenticates NTP, and chrony supports it:

```
# /etc/chrony/chrony.conf
server time.cloudflare.com iburst nts
```

- Expect short-lived certificates and tokens to be the default, and automate renewal and monitoring for expiry, because the lifetime of public TLS certificates is being cut in steps (the CA/Browser Forum has agreed on 47 days by 2029).
- Leap seconds are on their way out: the international measures body decided in 2022 to stop using them by 2035. Until then, test how your software behaves around one.

> **Key idea:** do not let the time of day decide whether your system can recover; use counters and lists you control, let a policy move them forward, keep a backstop on their speed, and be able to stop the clock.
