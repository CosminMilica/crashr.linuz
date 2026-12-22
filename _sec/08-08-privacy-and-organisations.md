---
title: "Privacy and organisations"
order: 8
level: economics
summary: "Why people say they value privacy but give it away, and why organisations swing from complacency to panic."
topics: ["privacy paradox", "salience", "dark patterns", "complacency"]
takeaways:
  - "The privacy paradox: people say they care about privacy yet give data away for very little."
  - "Context beats preference: strong privacy promises made students disclose less, a jokey devil logo made them disclose double."
  - "Burying settings or pre-ticking boxes is a design choice regulators now treat as deliberate."
  - "Organisations cycle through relaxing, denying, panicking and fixing; get steady funding before the crisis."
  - "Principal-agent problems mean staff pursue their own interests, so make someone senior answerable for abuse."
---

## The privacy paradox

Ask people in the street and they split roughly into thirds: privacy **fundamentalists** who never hand data over, people who **don't care**, and **pragmatists** in between who weigh each case. Watch what they do online or in shops and almost all of them give away sensitive data for very little. Privacy-enhancing products have mostly failed in the market. That gap between words and actions is the **privacy paradox**.

Economists have looked at privacy from several angles:

| View | Idea |
|---|---|
| secrecy (Posner, 1978) | privacy is hiding information, often to mislead others about yourself |
| social order (Hirshleifer, 1980) | privacy is a way of organising society, like respect for property, that supports autonomy |
| property rights (Varian, 1996) | give people rights over data about them and let contracts sort out the rest |
| price discrimination (Odlyzko, 2003) | dominant firms mine your behaviour to learn what you would pay and charge you that; efficient, maybe, but resented |
| externalities (Swire) | a telesales firm calls 100 people, sells to 3 and annoys 80; count the annoyance too, because it drives millions to screen calls or drop landlines |

## Why the paradox persists

Three things compound it:

1. **Many kinds of harm.** Discrimination in jobs, credit and insurance; payment fraud; stalking; intimate images shared without consent. Each feels remote until it happens.
2. **Context beats preference.** In Leslie John's experiment, students answered embarrassing questions in three settings. Strong privacy assurances made them disclose **less**, because the warnings made privacy salient. A jokey site with a smiling devil logo made them disclose about **twice as much** as the neutral control.
3. **The industry knows this.** It keeps privacy risks out of sight: the policy is findable but not on the front page, the bland text comes first and the bad news last, and cookie banners give an illusion of control that reassures most people.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 140" role="img" aria-label="Leslie John's experiment: people promised strong privacy disclosed less than a neutral control group, and people on a playful website disclosed about twice as much as the control group.">
    <g class="node node--muted"><rect x="1" y="5" width="280" height="36" rx="6" /><text x="141" y="23">privacy promised: less</text></g>
    <g class="node node--proc"><rect x="1" y="51" width="380" height="36" rx="6" /><text x="191" y="69">neutral site: control</text></g>
    <g class="node node--call"><rect x="1" y="97" width="758" height="36" rx="6" /><text x="380" y="115">playful site: about twice the control</text></g>
  </svg>
  <figcaption>How much people disclosed depended on the setting, not on their stated views (bar lengths are illustrative)</figcaption>
</figure>

Over time people did learn somewhat (more Facebook users tightened its open defaults), but a 2015 Pew survey after the Snowden revelations found **learned helplessness**: 93% of US adults said controlling who can get information about them mattered, only 6% were very confident that government agencies would keep their records safe, and few had done anything beyond clearing their browser history.

### Since 2020

| Change | What it shows |
|---|---|
| EU **GDPR** (since 2018) enforced with large fines | rights on paper need regulators with teeth |
| Apple's **App Tracking Transparency** (2021) asks before an app tracks you across other apps; most users say no | defaults and salience decide behaviour: ask plainly and people choose privacy |
| the EU **Digital Services Act** bans manipulative interface design (dark patterns) on online platforms | lawmakers now treat low salience as a deliberate design choice |
| the US still has no general federal privacy law; states such as California have their own | protection depends on where you live |

> **Note:** when you design a consent flow, the paradox is your problem too. A buried setting or a pre-ticked box will be read, by users and increasingly by regulators, as a choice you made for them.

## Organisations behave like people

Organisations repeat a predictable cycle. Fraud is low, so everyone relaxes. Attackers notice, abuse grows, and it is denied or blamed on customers as long as possible. Then it hits the news, executives panic, money flows for a year or two, things get fixed, and the crooks move on to the next bank or phone company. The book notes there always seems to be one bank and one phone company the bad guys are picking on.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="The complacency cycle: low fraud leads to complacency, then abuse that is denied, then news coverage and panic, then spending and fixes, then attackers move on to another target, and the organisation returns to low fraud.">
    <defs><marker id="org-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 30H278" marker-end="url(#org-head)" />
    <path class="edge" d="M480 30H557" marker-end="url(#org-head)" />
    <path class="edge" d="M659 50V108" marker-end="url(#org-head)" />
    <path class="edge" d="M559 130H482" marker-end="url(#org-head)" />
    <path class="edge" d="M280 130H203" marker-end="url(#org-head)" />
    <path class="edge" d="M101 110V52" marker-end="url(#org-head)" />
    <text class="edge-label" x="649" y="83" style="text-anchor: end">news</text>
    <text class="edge-label" x="111" y="83" style="text-anchor: start">repeat</text>
    <g class="node node--ok"><rect x="1" y="10" width="200" height="40" rx="8" /><text x="101" y="30">low fraud</text></g>
    <g class="node node--muted"><rect x="280" y="10" width="200" height="40" rx="8" /><text x="380" y="30">complacency</text></g>
    <g class="node node--call"><rect x="559" y="10" width="200" height="40" rx="8" /><text x="659" y="30">abuse, denied</text></g>
    <g class="node node--call"><rect x="559" y="110" width="200" height="40" rx="8" /><text x="659" y="130">panic</text></g>
    <g class="node node--proc"><rect x="280" y="110" width="200" height="40" rx="8" /><text x="380" y="130">spend and fix</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="200" height="40" rx="8" /><text x="101" y="130">crooks move on</text></g>
  </svg>
  <figcaption>Complacency, crisis, panic, repeat: the attackers just move to the next target</figcaption>
</figure>

Why organisations act this way:

| Lens | Explanation |
|---|---|
| administrative behaviour (Herbert Simon) | managers' decisions mix efficiency with loyalty, authority and their own incentives; goals and facts get tangled |
| principal–agent | employees (agents) pursue their own interests, which differ from the owners' (principals) |
| public choice | civil servants and politicians respond to incentives too; bureaucracies evolve to minimise blame |
| competition | the book argues competition matters more than public or private ownership: a firm with huge market power behaves internally like a government department |

For the security engineer, the lesson is to expect these frailties and plan around them: get steady funding before the crisis, measure abuse honestly, and make someone senior answerable for it.

### Since 2020

Regulators now force the issue at the top. The US SEC requires listed companies to disclose material cyber incidents within four business days (since December 2023). The EU's **NIS2** directive (national laws due from October 2024) makes management bodies of essential and important entities approve cyber risk measures and lets them be held liable for failures.

> **Key idea:** people and organisations act on what is salient, not on what they say they value. Design for that: make privacy the plain default, and give security steady ownership and funding instead of waiting for the next panic.
