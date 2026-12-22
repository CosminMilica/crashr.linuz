---
title: "Differential privacy"
order: 5
level: inference-control
summary: "Reconstruction attacks, the idea of differential privacy, epsilon as a privacy budget, central versus local noise, and how the 2020 US census actually used it."
topics: ["differential privacy", "epsilon", "privacy budget", "US census"]
takeaways:
  - "Answering many accurate queries lets an attacker solve for the database, so you must add noise."
  - "Differential privacy: answers are almost equally likely with or without your record, whatever the attacker knows."
  - "Laplace noise scaled to sensitivity divided by epsilon; small epsilon means strong privacy and noisy answers."
  - "Epsilon adds up across releases as a budget, and choosing its value is a policy decision."
  - "Central DP trusts the curator; local DP adds noise on each device, as randomised response does, and needs many users."
---

## Too many good answers leak everything

In 2003 Irit Dinur and Kobbi Nissim proved a hard limit. If a database answers queries that are each a sum over private bits, and every answer is close to the truth, an attacker does not need clever trackers: ask a lot of random queries, solve the linear equations, and almost the whole database comes out. This is a **reconstruction attack**.

So if you answer more than a few questions, you **must** add noise. The only question is how much. In 2006 Cynthia Dwork, Frank McSherry, Kobbi Nissim and Adam Smith answered it with **differential privacy** (DP), now the gold standard for statistical privacy.

## The idea

Compare two worlds that differ in one person: the database with your record, and the same database without it. A mechanism is differentially private if its answers are almost equally likely in both worlds. Then nobody watching the output can tell much about whether you were in, or what your record said.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="The database with your record and the database without it each go through the same mechanism, which computes the true count and adds random noise. One world gives 1,204 and the other 1,203. The probability of any answer differs between the two worlds by at most a factor of e to the epsilon.">
    <defs><marker id="dp-worlds-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 30H238" marker-end="url(#dp-worlds-head)" />
    <path class="edge" d="M201 130H238" marker-end="url(#dp-worlds-head)" />
    <path class="edge" d="M420 30H458" marker-end="url(#dp-worlds-head)" />
    <path class="edge" d="M420 130H458" marker-end="url(#dp-worlds-head)" />
    <path class="edge" d="M560 30H598" marker-end="url(#dp-worlds-head)" />
    <path class="edge" d="M560 130H598" marker-end="url(#dp-worlds-head)" />
    <g class="node node--proc"><rect x="1" y="10" width="200" height="40" rx="8" /><text x="101" y="30">with you</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="200" height="40" rx="8" /><text x="101" y="130">without you</text></g>
    <g class="node node--proc"><rect x="240" y="10" width="180" height="40" rx="8" /><text x="330" y="30">count + noise</text></g>
    <g class="node node--proc"><rect x="240" y="110" width="180" height="40" rx="8" /><text x="330" y="130">count + noise</text></g>
    <g class="node node--muted"><rect x="460" y="10" width="100" height="40" rx="8" /><text x="510" y="30">1,204</text></g>
    <g class="node node--muted"><rect x="460" y="110" width="100" height="40" rx="8" /><text x="510" y="130">1,203</text></g>
    <g class="node node--ok"><rect x="600" y="10" width="158" height="140" rx="8" /><text x="679" y="58">odds differ</text><text x="679" y="80">by at most</text><text x="679" y="102">e<tspan dy="-7" font-size="13">ε</tspan></text></g>
  </svg>
  <figcaption>Whatever answer comes out, it was almost as likely without you</figcaption>
</figure>

Formally: for any two databases *X* and *X′* that differ in one row, and any answer *a*, Pr[*M*(*X*) = *a*] ≤ e<sup>ε</sup> · Pr[*M*(*X′*) = *a*]. The guarantee holds against an attacker with unlimited computing power and any side information, which is why the book compares it to the one-time pad: it is a proof, not a hope.

## Noise and epsilon

The standard recipe adds noise from a **Laplace distribution**, scaled to the query's **sensitivity** (how much one person can change the true answer) divided by ε. One person changes a count by at most 1, so a count gets noise of typical size 1/ε. For sums, you first clamp each value to a range (say, incomes capped at 500,000) so that one person's effect is bounded.

| ε | Typical noise on a count | e<sup>ε</sup>: worst-case odds ratio | In words |
|---|---|---|---|
| 0.1 | about ±10 | 1.1 | strong privacy, noisy answers |
| 1 | about ±1 | 2.7 | a common research setting |
| 10 | about ±0.1 | about 22,000 | weak on paper |
| 1000 | none to speak of | astronomically large | the book: "basically publishing your raw data" |

Small ε means strong privacy and noisy answers; large ε means accurate answers and weak privacy. Mathematics cannot choose ε for you: it is a **policy decision** about how much accuracy is worth how much risk.

## A privacy budget

DP **composes**: if you answer one query with ε₁ and another with ε₂, the pair leaks at most ε₁ + ε₂. That is what classical methods lacked. ε becomes a **budget** you spend across every release from the same data:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code> ε = 1.0 </code><small>total budget</small></span>
    <span class="part part--plain"><code> = </code><small>&nbsp;</small></span>
    <span class="part part--2"><code> 0.5 </code><small>age table</small></span>
    <span class="part part--plain"><code> + </code><small>&nbsp;</small></span>
    <span class="part part--2"><code> 0.3 </code><small>income table</small></span>
    <span class="part part--plain"><code> + </code><small>&nbsp;</small></span>
    <span class="part part--3"><code> 0.2 </code><small>left for later</small></span>
  </div>
  <figcaption>Every answer spends budget; when it runs out, you stop answering or accept weaker privacy</figcaption>
</figure>

Practical systems use variants, such as (ε, δ)-DP or zero-concentrated DP, that allow a tiny chance of failure or track the budget more tightly in exchange for less noise.

## Central or local

| Model | Who adds the noise | Trust needed | Cost |
|---|---|---|---|
| **central** | a curator holding the raw data adds noise to published results | you must trust the curator and its security | little noise for good privacy |
| **local** | each device adds noise to its own data before sending it | none in the collector | far more noise; needs millions of users for useful totals |

The oldest local method is **randomised response**. Asked "did you cheat on your taxes?", you flip a coin in private. Heads: answer truthfully. Tails: flip again and say yes for heads, no for tails. Any single "yes" is deniable, but over thousands of answers the true rate can be estimated, because you know the coins alone produce a "yes" a quarter of the time. This particular scheme gives ε = ln 3, about 1.1.

## DP in practice

| Who | From | Model | Used for |
|---|---|---|---|
| US Census Bureau, OnTheMap | 2008 | central | maps of where people live and work; the first production use |
| Google, RAPPOR | 2014 | local | statistics on Chrome settings |
| Apple | 2016 | local | popular emoji, new words for keyboards, other usage statistics |
| Microsoft | 2017 | local | Windows usage telemetry |
| Google | 2020 | central | COVID-19 community mobility reports |
| US Census Bureau | 2021 | central | the 2020 census tables |
| machine learning (DP-SGD, 2016) | | central | training models with clipped, noisy gradients so no single training record dominates |

> **Note:** a DP label alone tells you little. Ask for ε, whether it is per query, per day or for life, and who holds the raw data. Researchers found that Apple's early deployment used budgets much larger than theorists would advise, and renewed them every day.

## The 2020 US census

US law keeps census answers confidential for 72 years. Before 2020 the Census Bureau attacked its own 2010 release. The confidential data came to about 44 bits per resident, but the published tables held far more numbers than that: billions of equations that could be solved for the data. Using reconstruction in the Dinur–Nissim style, staff rebuilt the records and, after linking them to commercial data, correctly re-identified a bit under a fifth of the population. The 2010 defence, **swapping** some very identifiable households between blocks, protected only those households; exact population counts per block were a real weakness.

For 2020 the Bureau switched to DP with a **TopDown** algorithm. It builds a noisy national table first, then splits it level by level, adding noise at each level and adjusting so the parts add up to the whole:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--3"><code>nation</code><small>almost exact</small></span>
    <span class="part part--plain"><code> › </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>state</code><small>totals exact</small></span>
    <span class="part part--plain"><code> › </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>county</code><small>small error</small></span>
    <span class="part part--plain"><code> › </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>tract</code><small>&nbsp;</small></span>
    <span class="part part--plain"><code> › </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>block group</code><small>&nbsp;</small></span>
    <span class="part part--plain"><code> › </code><small>&nbsp;</small></span>
    <span class="part part--4"><code>block</code><small>noisiest</small></span>
  </div>
  <figcaption>TopDown: each level is split from the one above, so big areas stay accurate and small ones carry the noise</figcaption>
</figure>

| Gain | Cost |
|---|---|
| everyone is protected, not just swapped households | numbers don't always match across tables: counts for separate tribes may not add up to the total for Native Americans |
| no need to list every source of side information | single blocks can look odd; users are told to add blocks together |
| fewer suppressed cells, and published error statistics | special cases need care: a prison must not turn into a dorm; household joins are sensitive |

How it actually turned out (2021 onward):

- The redistricting data came out in August 2021. The Bureau set a total budget equivalent to about **ε = 17.1 for person data** and about 2.5 for housing units, much higher than the 4 to 6 that the economic analysis cited in the book suggested. It was implemented with zero-concentrated DP, and state population totals were kept exact.
- Alabama sued in 2021 to stop the use of DP; a federal court refused to block it.
- Demographers criticised the accuracy for small areas and small groups. Later 2020 census products, such as the detailed demographic tables published from 2023, also used DP.

> **Note:** on paper e<sup>17</sup> is about 24 million, a weak worst-case bound. The budget is spread over many tables and levels, and the Bureau judged the accuracy worth it. It still protects everyone against the reconstruction attack that worked on 2010 data, which swapping did not.

The book's verdict: DP is the right tool when you want to answer a **known set of questions** about a population. It does not make arbitrary rich data safe to release; it measures precisely why that is impossible.

> **Key idea:** differential privacy promises that your presence barely changes any answer. Noise scaled to sensitivity over ε buys that promise, ε adds up across releases as a budget, and choosing ε is a policy decision, not a technical one.
