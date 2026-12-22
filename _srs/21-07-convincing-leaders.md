---
title: "Leadership"
order: 7
level: culture
summary: "Getting buy-in for security and reliability work: find the decider, build a case with data and allies, pick your battles, and escalate calmly."
topics: ["buy-in", "business case", "escalation", "priorities"]
takeaways:
  - "Find who actually decides, learn their pressures, and frame the ask in their terms, such as revenue, not only security."
  - "Build the case with data, plain-language education, allies and industry trends."
  - "A one-page summary with decision, options, cost and the risk of doing nothing beats a long deck."
  - "Pick battles you can win; a lost cause leaves data and allies for when the organization is ready."
  - "Escalate calmly: talk to someone neutral first, write a short factual summary, and name who decides in each chain."
---

## Work with the way decisions are made

Security and reliability work happens mostly out of sight and competes with features that earn revenue. To get it funded, you need to know who decides and what they care about. The usual steps:

1. **Find the decider.** It may be a senior executive, the CEO in a small company, a tech lead, a risk officer or a lawyer. For some changes it is a group across legal, engineering, product and communications. In an open-source project it may be the maintainers. In a few cases, such as the move of the web to HTTPS, it is a whole community and you need an industry consensus. It can even be you. Ask around if there is no written process.
2. **Learn their pressures**: boards, customers, deadlines, budgets. Where would your proposal rank in their list?
3. **Frame the ask** in their terms. A shield against floods that also keeps the shop up during a sale is a revenue argument, not only a security one.

## Build the case

| Step | What to do |
|---|---|
| gather data | measure what the change saves or prevents: developer hours, time to patch, outage minutes, incident count; a dashboard that shows teams their own progress works well |
| educate | talks, short briefings, and the lessons of red-team exercises and incidents told to leaders in plain language |
| align incentives | show the side benefits (revenue, speed, fewer irritating policies) and how you reduce fear and friction |
| find allies | people close to the decider who agree, and who can test your assumptions and numbers |
| use industry trends | how peers did it, public talks and reports, and an outside speaker if it helps |
| change the mood | for broad changes, talk about the problem long before you ask, until the new default feels normal |

Collect data with some thought: good data costs effort, and a clean dashboard that nobody trusts will not help. A one-page summary with the decision, the options, the cost and the risk of doing nothing beats a long deck.

<figure class="flow" style="--w: 766px">
  <svg viewBox="-2 -2 766 184" role="img" aria-label="Three steps: find the decider, learn their pressures, build the case. Then make the ask. If the answer is yes, plan the rollout. If the answer is no, park the plan and keep the data and allies.">
    <defs><marker id="cul7-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M221 32H269" marker-end="url(#cul7-head)" />
    <path class="edge" d="M491 32H539" marker-end="url(#cul7-head)" />
    <path class="edge" d="M651 54V82H381V108" marker-end="url(#cul7-head)" />
    <path class="edge" d="M271 132H223" marker-end="url(#cul7-head)" />
    <path class="edge" d="M491 132H539" marker-end="url(#cul7-head)" />
    <text class="edge-label" x="247" y="120">no</text>
    <text class="edge-label" x="515" y="120">yes</text>
    <g class="node node--proc"><rect x="1" y="10" width="220" height="44" rx="8" /><text x="111" y="32">find the decider</text></g>
    <g class="node node--proc"><rect x="271" y="10" width="220" height="44" rx="8" /><text x="381" y="32">learn pressures</text></g>
    <g class="node node--proc"><rect x="541" y="10" width="220" height="44" rx="8" /><text x="651" y="32">build the case</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="220" height="44" rx="8" /><text x="111" y="132">park, keep data</text></g>
    <g class="node node--call"><rect x="271" y="110" width="220" height="44" rx="8" /><text x="381" y="132">make the ask</text></g>
    <g class="node node--ok"><rect x="541" y="110" width="220" height="44" rx="8" /><text x="651" y="132">plan rollout</text></g>
  </svg>
  <figcaption>From "who decides?" to a decision, with a useful outcome even when the answer is no</figcaption>
</figure>

## Pick your battles

If you ask for everything all the time, people tune you out. Choose proposals that have a real chance, and stop pushing the ones that do not. A lost cause is not wasted: the data, the allies and the lessons you gathered stay on file. When the organization is ready (after an incident, a customer demand, a new leader), you can move first.

## Escalate calmly

Sometimes a breach, an outage or a standoff between two teams forces a decision up the chain. Make escalation a routine, not a fight:

1. Talk it through first with someone neutral: a mentor, tech lead or manager who sees both sides.
2. Write a short, factual summary with the options, the impact of each, and links to the data, bugs and designs.
3. Share it with your own leadership so merged or parallel escalations line up.
4. Present it to every affected management chain, and name who decides in each. They decide, or meet and decide together.

If escalation is part of the normal process, as in a security review where a product team and the reviewer can send an unresolved difference to their two senior leaders, it does not feel like confrontation.

> **Key idea:** convincing leaders is a method: find who decides, learn what pressures them, bring data, allies and aligned benefits, choose battles you can win, and escalate with a short factual summary.
