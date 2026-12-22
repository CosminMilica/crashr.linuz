---
title: "Queries & trackers"
order: 1
level: inference-control
summary: "Why stripping names is not anonymisation: four waves of re-identification, query set size limits, trackers, cell suppression, k-anonymity and adding noise."
topics: ["anonymisation", "tracker", "cell suppression", "k-anonymity"]
takeaways:
  - "Every answer a database gives is an equation about the people in it; the rule of three blocks only the obvious ones."
  - "A query set must cover between t and N minus t records, since a query over all but one is as revealing as one."
  - "A tracker pads a forbidden query with allowed ones and subtracts the padding; general trackers are usually easy to find."
  - "Cell suppression forces complementary cells to be hidden too, so useful tables soon turn mostly into \"D\"."
  - "k-anonymity generalises quasi-identifiers, but if all k records share one diagnosis, it leaks anyway."
---

## The promise and the problem

**Anonymisation** means removing identifying information from data so that researchers can still compute useful statistics, but nobody can learn facts about an identifiable person. **Inference control** is the set of techniques that try to make that true. The book's position is blunt: firms and governments have spent decades pretending that personal data can easily be anonymised and then used as an industrial raw material, and they keep being proved wrong.

| Term | Meaning |
|---|---|
| identifier | a field that names you directly: name, address, national ID number |
| quasi-identifier | fields that are harmless alone but identify you together: postcode, birth date, sex |
| de-identified | direct identifiers removed or replaced by a code |
| re-identification | linking a "de-identified" record back to the person |
| inference | learning a protected fact from facts you were allowed to see |

The limits were found in four waves, each driven by the data of its day:

| Wave | When | Data | Lesson |
|---|---|---|---|
| 1 | late 1970s–1980s | census tables, salary and grade databases | allowed queries can be combined to reveal one person |
| 2 | 1990s | computerised medical records | records rich in context stay identifiable without names |
| 3 | mid-2000s | search logs, film ratings | a handful of preferences is a fingerprint; differential privacy (2006) gives a theory |
| 4 | late 2010s on | phone location, social graphs, genomes | brokers sell "anonymous" traces that identify almost anyone |

The rest of this section follows those waves, then looks at differential privacy and at the gap between what anonymisation can do and what people want from it.

## Two ways to protect a database

Census data were the first systematic case: sensitive facts about every resident, released as statistics by state, county and district to draw electoral maps and allocate money.

| Approach | How | Example |
|---|---|---|
| sanitise once | release a cleaned copy up front | US census tapes until the 1960s: a 1-in-1000 sample, names and exact addresses removed, noise added, extreme values (very high incomes) suppressed |
| control each query | keep the real data, decide per question whether to answer | "answer nothing computed from fewer than three people" (the **rule of three**) |

Mathematically they are the same problem: only so many statistics can safely be released from given data. You either choose them in advance or let the users choose them one at a time.

Per-query rules were broken again and again by **trackers**: a series of allowed questions, each adding context ("households of two", "...earning 50 to 55k", "...headed by a man aged 40 to 45"), that home in on one person. In intelligence work the same idea is an **aggregation attack**: harmless pieces, such as public lists of diplomatic postings over the years, add up to a secret, such as who works for a signals agency.

## The basic theory

Dorothy Denning and others worked this out around 1980. The book notes that people building privacy systems today often repeat the mistakes of that era because they never read it.

- A **characteristic formula** selects a **query set** of records ("all engineers in London").
- The smallest sets you can describe, combining every attribute or its negation, are **cells**.
- A statistic over too small a set is **sensitive**. The goal is to disclose no sensitive statistic.
- Protection is **precise** if everything not sensitive can still be released. Imprecise protection costs usefulness.

### Query set size control

The obvious rule is a minimum size *t*: refuse any query over fewer than *t* records. That alone fails, because a query over *all but one* record is just as revealing. So a query over *N* records must cover between *t* and *N − t* of them:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code> 0 … t−1 </code><small>refused: too few</small></span>
    <span class="part part--3"><code>  t … N−t  </code><small>answered</small></span>
    <span class="part part--4"><code> N−t+1 … N </code><small>refused: too many</small></span>
  </div>
  <figcaption>The size of a query set must stay away from both ends</figcaption>
</figure>

Even that is not enough, because two allowed queries can differ by one person:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 176" role="img" aria-label="Query A asks for the sum of salaries of all 12 engineers and is allowed. Query B asks for the sum of salaries of engineers under 60, which covers 11 people, and is also allowed. A returns 1,020,000 and B returns 905,000. Subtracting B from A gives 115,000, the exact salary of the one engineer aged 60 or over.">
    <defs><marker id="trackers-diff-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M301 38H388" marker-end="url(#trackers-diff-head)" />
    <path class="edge" d="M301 138H388" marker-end="url(#trackers-diff-head)" />
    <path class="edge" d="M480 88H578" marker-end="url(#trackers-diff-head)" />
    <text class="edge-label" x="345" y="28">1,020,000</text>
    <text class="edge-label" x="345" y="128">905,000</text>
    <text class="edge-label" x="529" y="78">115,000</text>
    <g class="node node--proc"><rect x="1" y="10" width="300" height="56" rx="8" /><text x="151" y="28">A: engineers, any age</text><text x="151" y="50">12 rows: allowed</text></g>
    <g class="node node--proc"><rect x="1" y="110" width="300" height="56" rx="8" /><text x="151" y="128">B: engineers under 60</text><text x="151" y="150">11 rows: allowed</text></g>
    <g class="node node--muted"><rect x="390" y="10" width="90" height="156" rx="8" /><text x="435" y="88">A − B</text></g>
    <g class="node node--call"><rect x="580" y="60" width="178" height="56" rx="8" /><text x="669" y="78">one person's</text><text x="669" y="100">salary leaked</text></g>
  </svg>
  <figcaption>A tracker: two queries that each pass the size check, whose difference is one person</figcaption>
</figure>

So you must also refuse a pair of queries over sets *K* inside *L* when *L* has fewer than *t* records more than *K*.

### Trackers

The salary example is an **individual tracker**: a formula built for one forbidden answer. A **general tracker** is a padding formula you can add to *any* forbidden query, ask the padded versions, and subtract the padding back out. Denning, Denning and Schwartz showed in the late 1970s that general trackers are usually easy to find: as long as the minimum query set size is below about a quarter of the records and query types are otherwise unrestricted, one exists. Auditing queries to spot every such combination is NP-complete, so you cannot simply check your way out.

### Cell suppression

Suppose a firm publishes the total bonus paid in each department and office, plus the row and column totals, so staff can check fairness. Cells with fewer than three people are sensitive. Headcounts:

| | London | Paris | Berlin |
|---|---|---|---|
| Sales | 14 | 9 | **2** |
| Support | 11 | 6 | 8 |
| Ops | 7 | 12 | 5 |

Hiding Sales/Berlin is not enough: Sales row total minus London and Paris gives it back. So you hide a second cell in that row (Sales/Paris), a second in that column (Ops/Berlin), and then Ops/Paris, or the hidden values can be solved from the other totals:

| | London | Paris | Berlin |
|---|---|---|---|
| Sales | 14 | D | D |
| Support | 11 | 6 | 8 |
| Ops | 7 | D | D |

This is **complementary cell suppression** (Tore Dalenius). Hiding one cell forces a rectangle of four; with *m* dimensions (add sex, age band...), it forces 2<sup>m</sup> − 1 extra cells. Useful tables soon turn into mostly "D". And it may still leak: totals bound the hidden values, and side facts such as "no total is negative" narrow them further.

> **Note:** a small department of two can each subtract their own bonus from a published pair total and learn the other's exactly. Self-knowledge is side information too.

### Other controls

| Control | Idea | Weakness |
|---|---|---|
| **k-anonymity** (Samarati, Sweeney) | generalise quasi-identifiers (postcode 02139 → 021\*\*, age 34 → 30–39) until each record looks like at least *k* − 1 others | a recipe, not a proof; if all *k* share the same diagnosis, the diagnosis leaks |
| l-diversity, t-closeness (2006–07 follow-ups) | also require variety in the sensitive value within each group | still breaks with rich background knowledge |
| implied queries control | allow a query on *m* attributes only if all 2<sup>m</sup> true/false combinations have at least *k* records | expensive, kills many queries |
| maximum order control | limit how many attributes one query may combine | must be severe: about 33 bits identify any human |
| query lattice | mark attribute combinations as allowed or forbidden; anything above a forbidden one is forbidden too | needs a known, stable schema |
| n-respondent, k%-dominance | refuse a statistic if *n* or fewer contributors make up *k*% of it | protects outliers, not ordinary people |
| query overlap control | remember what each user has seen; refuse anything that completes a sensitive fact | cost grows over time; users collude or register twice |

The lattice case: with area (A), birth year (B) and condition (C), queries on A, B, C, AB and BC may be fine while AC is sensitive, which makes ABC sensitive too. Rare values are often handled by moving them up a level: count the very rich or a rare disease nationally, never locally.

### Randomisation

Query control alone costs too much accuracy, so it is combined with noise that hurts the attacker more than the honest analyst:

| Technique | How |
|---|---|
| perturbation | add zero-mean noise to the data; hurts small samples, exactly where you need protection |
| controlled tabular adjustment | replace sensitive cells with other values, then adjust the rest so the sums still add up |
| random sample queries | answer every query from a random sample of fixed size, seeded by the query so answers repeat |
| swapping | exchange some records between areas: a family in one town is swapped with a similar family in the next county |

Until 2006 all of these were ad hoc: nobody could say how much protection a given amount of noise bought. [Differential privacy]({{ site.baseurl }}{% link _sec/11-05-differential-privacy.md %}) answered that question.

> **Key idea:** every answer a database gives is an equation about the people in it. Size limits, suppression and k-anonymity block the obvious equations, but trackers combine allowed answers into forbidden ones, so classical controls need noise, and noise needs a theory.
