---
title: "Sideways walls"
order: 1
level: boundaries
summary: "Multilateral security: stopping information flowing across between peer groups, not just down a hierarchy, and why centralised data makes it harder."
topics: ["multilateral security", "lateral flow", "aggregation", "need to know"]
takeaways:
  - "Multilevel security stops information flowing down; multilateral security stops it flowing across between peers."
  - "Centralising sensitive data raises its value and the number of people who can reach it at the same time."
  - "Ask of any lateral control: is it feasible, what does it cost to run, and will the organisation enforce it?"
  - "Walls must cover side channels: the bare fact that patient X paid doctor Y hints at what X suffers from."
---

## Across, not down

**Multilevel security** (the previous section) stops information flowing *down*: from Top Secret to Secret, from Secret to Open. Most real privacy and confidentiality problems are different. You want to stop information flowing *across*, between groups at the same level: one client's file and another's, one patient's notes and the receptionist at the next desk, one country desk and the next. This is **multilateral** (or lateral) security.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 250" role="img" aria-label="Left: multilevel security, four levels stacked from Open at the bottom to Top Secret at the top, with information allowed to flow upward only. Right: multilateral security, five side-by-side groups A to E, each separated from the others, all drawing on shared data below.">
    <defs><marker id="sideways-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="190" y="14">multilevel: walls run across</text>
    <text class="edge-label" x="580" y="14">multilateral: walls run down</text>
    <path class="edge" d="M20 220V34" marker-end="url(#sideways-head)" />
    <path class="edge" d="M440 152V178" marker-end="url(#sideways-head)" />
    <path class="edge" d="M510 152V178" marker-end="url(#sideways-head)" />
    <path class="edge" d="M580 152V178" marker-end="url(#sideways-head)" />
    <path class="edge" d="M650 152V178" marker-end="url(#sideways-head)" />
    <path class="edge" d="M720 152V178" marker-end="url(#sideways-head)" />
    <g class="node node--call"><rect x="40" y="30" width="300" height="40" rx="8" /><text x="190" y="50">TOP SECRET</text></g>
    <g class="node node--proc"><rect x="40" y="80" width="300" height="40" rx="8" /><text x="190" y="100">SECRET</text></g>
    <g class="node node--proc"><rect x="40" y="130" width="300" height="40" rx="8" /><text x="190" y="150">CONFIDENTIAL</text></g>
    <g class="node node--muted"><rect x="40" y="180" width="300" height="40" rx="8" /><text x="190" y="200">OPEN</text></g>
    <g class="node node--proc"><rect x="410" y="30" width="60" height="120" rx="8" /><text x="440" y="90">A</text></g>
    <g class="node node--proc"><rect x="480" y="30" width="60" height="120" rx="8" /><text x="510" y="90">B</text></g>
    <g class="node node--proc"><rect x="550" y="30" width="60" height="120" rx="8" /><text x="580" y="90">C</text></g>
    <g class="node node--proc"><rect x="620" y="30" width="60" height="120" rx="8" /><text x="650" y="90">D</text></g>
    <g class="node node--proc"><rect x="690" y="30" width="60" height="120" rx="8" /><text x="720" y="90">E</text></g>
    <g class="node node--call"><rect x="410" y="180" width="340" height="40" rx="8" /><text x="580" y="200">shared data</text></g>
  </svg>
  <figcaption>Multilevel: information may only rise. Multilateral: peers A to E must not see each other's data</figcaption>
</figure>

## Five settings, one problem

| Setting | What goes wrong if access is too wide | Usual boundary |
|---|---|---|
| intelligence | over a million US staff hold Top Secret clearances; one with too much access becomes a Snowden, or worse an Ames | **compartments**: an analyst on Argentina sees only Top Secret reports on that region |
| wildlife protection | poachers, organised crime and corrupt insiders learn where the animals are | access shared across many conservancies, with no central clearance authority |
| healthcare | staff browse celebrities' records; a central database of a billion records gets sold on | access limited to the ward or department; patients may forbid use outside their direct care |
| social care, schools | pressure to "share data" about children leads to unsafe, unlawful systems | the UK scrapped a database of all children in 2010 |
| banks, accountants | a manager advises one client using a competitor's confidential figures | **Chinese walls**; staff see an account only after the customer authorises it, for example by passing security questions on the phone |

The common root: **centralising sensitive data makes the asset more valuable and gives more people access to it, both at once.** The benefits of a network can grow faster than linearly; so can the harms. The usual fix is to limit how much any one person sees.

## Three questions for any lateral control

1. **Is it technically feasible?** Fine-grained control is hard to design.
2. **What does it cost to run?** Every wall slows somebody's work.
3. **Will the organisation enforce it?** Often the deciding factor. Different departments, even under one boss, have different incentives.

The book's contrast: with multilevel security the *mechanisms* are hard to get right; with fine-grained lateral control the *policy* is. Are groups static or dynamic? Who sets them: national law, commercial law, professional ethics, or the users themselves, as with your list of friends on a social network? What happens when people fight over the rules or lie to each other? Wildlife protection is technically complex but simple in policy; healthcare uses standard mechanisms but has "wicked" policy problems.

## Kinds of lateral boundary

Take a tax office whose staff have browsed celebrities' returns, sold data and leaked incomes in divorce cases. A sensible rule is that staff may not see returns from another region or another industry except under strict controls. The boundaries are now mostly vertical, as in the right half of the figure. Such boundaries come in several kinds:

| Kind | Example |
|---|---|
| **organisational** | a spy agency hides the names of its agents in one country from the desk that targets another |
| **relationship-based** | a law firm keeps different clients', and different partners' clients', affairs apart |
| **mixed** | medical confidentiality is a patient's legal right, enforced by limiting access to one department or practice |
| **volumetric** | a conservancy releases a few leopard photos, but not the whole collection, which would show where to set traps |

> **Note:** walls must also cover **side channels**. The bare fact that patient X paid doctor Y hints at what X suffers from. Billing, logs and metadata leak across walls that the main records respect.

In access-control terms this is the [access matrix]({{ site.baseurl }}{% link _sec/06-01-access-matrix.md %}) with rules that depend on relationships and history, usually enforced as [mandatory]({{ site.baseurl }}{% link _sec/06-03-dac-and-mac.md %}) policy that individual users cannot override.

> **Key idea:** multilateral security puts walls between peers, not between levels. Centralising data raises both its value and the number of people who can reach it, so the real work is limiting how much each person sees, and making the organisation care enough to enforce it.
