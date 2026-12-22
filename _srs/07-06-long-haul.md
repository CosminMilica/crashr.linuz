---
title: "The long haul"
order: 6
level: designing-for-change
summary: "The long-term change: multi-year work driven by regulation or the ecosystem. Measure it, document it, keep support, and accept a long tail. Examples: HTTPS everywhere and post-quantum crypto."
topics: ["long-term change", "compliance checks", "HTTPS", "crypto agility"]
takeaways:
  - "The risk of a multi-year change is losing momentum, so define \"done\" as a number you can compute and track it automatically."
  - "Keep the design doc current, one dashboard for engineers and executives, and aim for compliance-check coverage like test coverage."
  - "HTTPS everywhere: measure first, make certificates free and automated, give a business reason, escalate warnings slowly."
  - "For post-quantum, inventory public-key use, design for agility, roll out hybrids by group and track the tail."
  - "Shorter certificate lifetimes make automated renewal a requirement, so practise rotation now."
---

## When the change takes years

Some changes cannot be done in a quarter. They need new architecture, or they depend on a whole industry, or an outside body sets a distant deadline: a regulation, a browser or platform rule, a standard that retires an old protocol. The risk is not a bad rollout. It is **losing momentum**: people change jobs, priorities shift, sponsors forget.

| Need | How |
|---|---|
| a clear goal and a measure | define "done" as a number you can compute, not a feeling |
| continuity | keep the design doc and the status current, so a new owner can take over in a day |
| automatic progress tracking | a configuration check or test per system, not a person with a spreadsheet |
| self-service | teams can apply the change **and** the check themselves |
| one source of truth | the same dashboard serves the engineers and the executive summary |
| motivation | finite goals, visible progress, concrete examples of impact |
| a view of the tail | decide up front what to do about the last few percent |

Aim for **compliance-check coverage** the way you aim for test coverage: every system in scope should be measured, not only the ones whose owners are keen. Publishing the results openly motivates teams and removes duplicated reporting.

> **Note:** if the change is not mandatory, 80 or 90 percent adoption still reduces risk in a measurable way, and may be a success. If it is mandatory, the tail is your problem, and an exception process with expiry dates is better than silence.

## Example: HTTPS everywhere

Moving the web to HTTPS took roughly a decade of work by browser makers, certificate authorities, hosting providers and site owners. A few of the moves that mattered:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 258" role="img" aria-label="An illustrative adoption curve rising slowly at first, then steeply, then flattening. Four phases run along the bottom: research, outreach and tools, incentives, and long tail. A dashed line marks 80 to 90 percent adoption, reached early in the long tail phase.">
    <path class="edge" d="M60 200H730" />
    <path class="edge" d="M60 200V20" />
    <path d="M60 196 C 160 196, 220 192, 280 170 C 340 148, 380 120, 430 96 C 480 72, 520 52, 580 44 C 640 38, 690 36, 730 35" fill="none" stroke="#2dd4bf" stroke-width="3" />
    <path d="M60 50H730" fill="none" stroke="#9ca3af" stroke-width="1.5" stroke-dasharray="6 5" />
    <text class="edge-label" x="200" y="40">80 to 90 percent: a real win</text>
    <text class="edge-label" x="95" y="14">adoption</text>
    <rect class="band" x="60" y="212" width="150" height="30" rx="6" />
    <rect class="band" x="214" y="212" width="176" height="30" rx="6" />
    <rect class="band" x="394" y="212" width="166" height="30" rx="6" />
    <rect class="band" x="564" y="212" width="166" height="30" rx="6" />
    <text class="band-label" text-anchor="middle" x="135" y="227">research</text>
    <text class="band-label" text-anchor="middle" x="302" y="227">outreach, tools</text>
    <text class="band-label" text-anchor="middle" x="477" y="227">incentives</text>
    <text class="band-label" text-anchor="middle" x="647" y="227">long tail</text>
  </svg>
  <figcaption>Illustrative shape only, not measured data: slow start, a steep middle, and a tail that never quite ends</figcaption>
</figure>

- **Research before strategy.** Measure what share of traffic is already encrypted, where it lags, how people read the browser's warnings, and which web features could safely require HTTPS.
- **Make it cheap.** Free, automated certificates (Let's Encrypt, with the ACME protocol) removed the cost and the manual renewal chore.
- **Give a business reason.** Powerful new browser features, such as offline support, were offered only to HTTPS sites, and HTTP/2 is used over TLS in practice. Developers could argue for the work in terms of product benefits, not only safety.
- **Escalate warnings slowly.** Browser warnings for insecure pages grew over years, and each step was checked against user behaviour.
- **Overcommunicate and build consensus.** Blogs, mailing lists and partners, with extra effort where adoption lagged, and several browser vendors moving the same way.

The lessons carry over to any internal programme: understand the ecosystem first, communicate on every channel, tie the change to what each group wants, and build a shared direction instead of a lone mandate.

## Example: moving to post-quantum cryptography

A change you are probably facing now. Standards bodies finished the first post-quantum algorithms in 2024 (NIST published FIPS 203, 204 and 205), and large providers already offer hybrid key exchange, which combines a classical and a post-quantum algorithm. Data recorded today could be decrypted later by a future quantum computer, so long-lived secrets are the first concern. The practical work is slow, wide and mostly unglamorous:

1. **Inventory** every place you use public-key crypto and how long the data must stay secret.
2. **Design for agility**: algorithms and key sizes should be configuration and library choices, not baked into formats and protocols.
3. **Roll out hybrids** where the protocol supports them, group by group, with measurement.
4. **Track the tail**: embedded devices, partners and old clients will take years.

The same pressure exists on certificate lifetimes. The web's certificate rules are moving toward much shorter lifetimes, on an agreed schedule that ends well below a year. That makes automated renewal a requirement, not a nicety, and it is a good reason to practise key and certificate rotation now.

> **Key idea:** a multi-year change survives on measurement, documentation and sponsorship. Automate the checks, publish the progress, give every group a reason to move, and treat the last 10 percent as a separate, explicit decision.
