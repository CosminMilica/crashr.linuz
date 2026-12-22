---
title: "Human error"
order: 2
level: psychology
summary: "Slips, lapses and mistakes, why people ignore warnings, and designing for users unlike you."
topics: ["slips", "mistakes", "habituation", "diversity"]
takeaways:
  - "Errors are predictable: slips, capture errors, post-completion errors (card back before cash), rule mistakes and misconceptions."
  - "Look for the padlock is obsolete advice because most phishing sites have HTTPS too."
  - "Habituation kills warnings: warn rarely, be specific, make the safe choice the default, and block truly dangerous actions."
  - "Run a cognitive walkthrough aimed at attack points, as a code review hunts for bugs."
  - "Design for users unlike you: older people, children, disabled users and people fleeing abuse."
---

## How memory really works

Memory is not a video recorder. The brain stores fragments across networks and rebuilds a memory each time you recall it, so memories drift and can be manipulated. Two well-known results: things repeated often are easier to remember, and so are things learned in context. Marketers and scammers use these results; most system designers ignore them.

Broad rules of thumb are risky. "People can hold seven, plus or minus two, items" led many designers to cap menus at five entries. But people find a menu by remembering where to look, then scanning it, and scanning ten items is only about twice as slow as scanning five. The real limits are screen size and, for spoken menus, about three or four options. Check the detail before you apply a famous result.

Today most of this knowledge lives in **human-computer interaction (HCI)** research. Its key idea for security: users build **mental models** of a system, and theirs differ from the developer's. Methods such as **task analysis** and **cognitive walkthrough** expose the gap.

## Three kinds of error

Safety engineers sorted human errors long ago, and the categories map straight onto attacks. The same mental shortcuts (schemata) that let us recognise faces and words fast also fail when the wrong one fires.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="At the skill level people make slips and lapses, which typosquatters and click-OK prompts exploit. At the rule level they apply the wrong rule, which phishers exploit with a brand name inside a URL. At the knowledge level they hold misconceptions, which lead to misused crypto APIs.">
    <defs><marker id="err-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="edge-label" x="91" y="16">level</text>
    <text class="edge-label" x="350" y="16">error</text>
    <text class="edge-label" x="639" y="16">attackers use</text>
    <path class="edge" d="M182 52H248" marker-end="url(#err-head)" />
    <path class="edge" d="M451 52H518" marker-end="url(#err-head)" />
    <path class="edge" d="M182 112H248" marker-end="url(#err-head)" />
    <path class="edge" d="M451 112H518" marker-end="url(#err-head)" />
    <path class="edge" d="M182 172H248" marker-end="url(#err-head)" />
    <path class="edge" d="M451 172H518" marker-end="url(#err-head)" />
    <g class="node node--proc"><rect x="1" y="30" width="180" height="44" rx="8" /><text x="91" y="52">skill</text></g>
    <g class="node node--proc"><rect x="1" y="90" width="180" height="44" rx="8" /><text x="91" y="112">rules</text></g>
    <g class="node node--proc"><rect x="1" y="150" width="180" height="44" rx="8" /><text x="91" y="172">knowledge</text></g>
    <g class="node node--muted"><rect x="250" y="30" width="200" height="44" rx="8" /><text x="350" y="52">slip, lapse</text></g>
    <g class="node node--muted"><rect x="250" y="90" width="200" height="44" rx="8" /><text x="350" y="112">wrong rule</text></g>
    <g class="node node--muted"><rect x="250" y="150" width="200" height="44" rx="8" /><text x="350" y="172">misconception</text></g>
    <g class="node node--call"><rect x="520" y="30" width="238" height="44" rx="8" /><text x="639" y="52">typosquat, "OK"</text></g>
    <g class="node node--call"><rect x="520" y="90" width="238" height="44" rx="8" /><text x="639" y="112">brand in URL</text></g>
    <g class="node node--call"><rect x="520" y="150" width="238" height="44" rx="8" /><text x="639" y="172">misused crypto</text></g>
  </svg>
  <figcaption>Each level of thinking fails in its own predictable way</figcaption>
</figure>

| Error | What happens | Example | Design response |
|---|---|---|---|
| **Slip** | a practised action misfires | pressing the wrong button, mistyping a domain | make dangerous actions need a different sequence from routine ones |
| **Lapse / capture error** | the habitual action runs instead of the intended one | driving home when you meant to go shopping; clicking "OK" on every pop-up | don't let the dangerous choice sit where the habitual one usually is |
| **Post-completion error** | once the goal is reached, the clean-up step is forgotten | leaving the card in an ATM that pays out cash first | put the goal last: give the card back before the cash |
| **Rule mistake** | under overload, people follow the strongest or most general rule | "https means secure"; "the bank's name is in the link" | don't rely on users applying subtle rules |
| **Misconception** | the person doesn't understand the system, or pretends to | "Why Johnny Can't Encrypt": students could not use PGP correctly | make the safe path need no expert knowledge |

Typosquatters register domains one keystroke away from popular ones and collect the slips. Phishers rely on rule mistakes: for most people, spotting a familiar name beats working out where it sits in the address.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--plain"><code>https://</code><small>proves nothing</small></span>
    <span class="part part--4"><code>www.examplebank</code><small>bait: any text</small></span>
    <span class="part part--1"><code>.secure-login.com</code><small>the real owner</small></span>
    <span class="part part--plain"><code>/signin</code><small>path</small></span>
  </div>
  <figcaption>The site belongs to whoever registered secure-login.com, not to the bank</figcaption>
</figure>

> **Note:** "look for the padlock" is obsolete advice. Free certificates made HTTPS universal, so most phishing sites have one too. Chrome replaced the padlock icon in 2023 because people read it as "this site is trustworthy".

Programmers have misconceptions as well. Access controls and crypto APIs are hard to understand and easy to misuse, code often seems to work even when the protection is wrong, and developers copy snippets from each other and from Q&A sites, so the errors spread.

## Affordances and traps

An **affordance** is what an object invites you to do: a chair invites sitting, a handle invites pulling. Software trains its users the same way, through what it makes easy. That cuts both ways: a designer can build a trap, just as a pit covered with leaves looks like solid ground. People also rely on smooth "flows" of perception for tasks like driving or landing a plane, and disrupting a flow causes errors.

Security is harder than safety because a thinking attacker provokes the errors on purpose. Expect attackers to:

- trigger predictable errors such as capture errors;
- exploit misleading affordances;
- disrupt the flows that safe operation depends on;
- find or create gaps between the user's mental model and the real logic.

To find these, run a **cognitive walkthrough aimed at attack points**, the way a code review hunts for bugs. Attackers share what worked, so study past attacks.

## Habituation and warnings

People who see the same warning again and again stop reading it. This is **habituation**, and studies that track eye movements and brain activity show attention to a repeated warning dropping off fast. Software trains people to click "OK" to get their work done, so a warning that appears every day protects nothing on the day it matters.

| Rule | Why |
|---|---|
| Warn rarely | every false alarm trains users to dismiss the next one |
| Be specific | "this site is pretending to be your bank" beats "certificate error" |
| Make the safe choice the default button | habit then works for you |
| Block truly dangerous actions instead of warning | a decision the user can't get wrong is better than a warning |
| Use a different gesture for dangerous actions | a routine click can't confirm them by accident |

The [sudo]({{ site.baseurl }}{% link _modules/02-20-sudo.md %}) password prompt is a small example of the last rule: running a command as root needs a step that normal commands don't.

## Design for people unlike you

Products are built by default for their builders. Many women have died because crash-test dummies and medical tests were modelled on men, and protective gear from stab vests to spacesuits was cut for men first. Software is mostly written by young men, yet about half its users are women. Some findings:

- Women make more use of peripheral vision, and larger displays reduced the gender gap in one set of experiments.
- In US surveys, risks are judged lower by men and by white people. Most of that comes from a minority of white men (about 30%) who rate many hazards as extremely low.
- When the book's author and Tyler Moore tested banks' anti-phishing advice, men found it easier to follow than women.

The book argues that most of these differences are learned, not innate: brain-imaging work shows each brain is a mosaic of "male" and "female" features, and girls' performance gaps appear only around age six or seven, after years of social cues. Whatever the cause, an engineer works with the world as it is.

| Users who get missed | Risk if you ignore them |
|---|---|
| older people, children | can't follow security advice, easy scam targets |
| people with dyslexia, learning difficulties or poor English | the safe path is unusable, and you may face legal trouble |
| people with disabilities | locked out entirely (accessibility laws such as the European Accessibility Act, in force since June 2025, now require access) |
| people fleeing abusive partners | location sharing, shared accounts and "helpful" recovery features expose them |

A token tester from an under-represented group is not enough. Diversity matters in governance, market research, design, development and testing; if your developers are all alike, make up for it elsewhere.

> **Key idea:** human errors are predictable: slips at the skill level, wrong rules, and misconceptions. Attackers provoke them on purpose, so design dangerous actions to be different, warnings to be rare, and the safe path to work for every kind of user.
