---
title: "Social leaks"
order: 6
level: side-channels
summary: "Side channels at the application and social layer: pizza deliveries, billing records, metadata and location data, why de-identification isn't a fix, and privacy as contextual integrity."
topics: ["metadata", "inference", "contextual integrity", "location data"]
takeaways:
  - "The leak is often not the record but its side effects: billing, deliveries, schedules, and even an absence that spoke."
  - "Metadata is revealing: Strava heatmaps showed patrol routes in military bases, and a few location points pick out one person."
  - "De-identified data is not anonymous, which was one push behind the GDPR."
  - "Contextual integrity: privacy harm happens when information leaves the context and expectations where it was created."
  - "Check every flow out of a context, including side effects that create new flows, such as billing to an insurer."
---

## Leaks in what people and systems do

Many side channels sit in the application layer, in ordinary records and routines, and are easy to miss:

- **The pizza meter.** A jump in late-night pizza deliveries to the Pentagon has long been said to signal a coming military operation. No secret system leaked; the logistics around it did.
- **An absence that spoke.** In the UK, visits to sexual health (GUM) clinics are specially protected and aren't shared with the family doctor without consent. Yet one woman's visit leaked anyway:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 90" role="img" aria-label="A sexual health clinic does a routine smear test. The health insurer, which paid for it, skips the usual recall letter to avoid paying twice. Because the family doctor knew the test was due, the missing recall reveals the clinic visit.">
    <defs><marker id="social-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 45H193" marker-end="url(#social-head)" />
    <path class="edge" d="M366 45H388" marker-end="url(#social-head)" />
    <path class="edge" d="M561 45H583" marker-end="url(#social-head)" />
    <g class="node node--muted"><rect x="1" y="15" width="170" height="60" rx="8" /><text x="86" y="35">clinic does</text><text x="86" y="57">smear test</text></g>
    <g class="node node--proc"><rect x="195" y="15" width="170" height="60" rx="8" /><text x="280" y="35">insurer pays,</text><text x="280" y="57">skips recall</text></g>
    <g class="node node--muted"><rect x="390" y="15" width="170" height="60" rx="8" /><text x="475" y="35">doctor knew</text><text x="475" y="57">test was due</text></g>
    <g class="node node--call"><rect x="585" y="15" width="174" height="60" rx="8" /><text x="672" y="35">gap reveals</text><text x="672" y="57">clinic visit</text></g>
  </svg>
  <figcaption>No protected record crossed the wall; a missing letter did</figcaption>
</figure>

The pattern is the same as in [Sideways walls]({{ site.baseurl }}{% link _sec/10-01-sideways-walls.md %}): billing, scheduling and other side effects carry what the main records keep secret.

## Metadata and traces

Who talks to whom, when and from where is often more revealing than what is said. A former head of the NSA and CIA, Michael Hayden, put it bluntly in 2014: "We kill people based on metadata." The inference-control section covered the tools in depth; the side-channel view adds that such traces are produced as a by-product, by systems never meant to publish them:

| Trace | What it revealed |
|---|---|
| fitness app heatmap (Strava, 2018) | patrol routes inside military bases, from soldiers' runs ([Wildlife data]({{ site.baseurl }}{% link _sec/10-03-wildlife-data.md %})) |
| location history, holiday dates | one person picked out of an "anonymous" dataset from a few points ([Traces & graphs]({{ site.baseurl }}{% link _sec/11-04-traces-and-graphs.md %})) |
| advertising location data | *Update:* in 2021 a US publication bought commercial location data from a dating app, matched it to a senior priest's movements and published the result; he resigned. In 2024 the US FTC banned a broker, X-Mode, from selling sensitive location data such as visits to clinics and places of worship |

## De-identification is not a cure

The book argues that policymakers and the tech industry have long pretended that **de-identified** data, such as medical records with names removed, stops being sensitive and can be traded as a raw material. Scandal after scandal has shown otherwise, and that was one push behind the EU's **GDPR** (2018). [Queries & trackers]({{ site.baseurl }}{% link _sec/11-01-trackers.md %}) and [The anonymity gap]({{ site.baseurl }}{% link _sec/11-06-anonymity-gap.md %}) explain why removing names rarely makes people anonymous.

## Privacy as contextual integrity

Helen Nissenbaum defines privacy as **contextual integrity**: information flows carry norms from the context where they arise. Most privacy harms happen when information moves from one context to another, from the clinic to a newspaper, or from a fitness app to an adversary's map. Seen this way:

| Question | Example |
|---|---|
| where was the information created, and under what expectations? | a clinic visit, shared with a nurse |
| which flows match those expectations? | the clinic to a lab; the patient's consent to the family doctor |
| which side effects create new flows? | billing to the insurer, a missing recall letter, an advertising SDK in a clinic app |

Devices with rich sensors aren't the only problem. Mass collection of data for advertising, with no effective way to opt out, leaks far more. The book takes this up in its chapter on surveillance and privacy.

> **Key idea:** the leak is often not the record but its side effects: payments, schedules, deliveries, metadata and location traces. Check every flow that leaves the context where information was created, including what an absence reveals.
