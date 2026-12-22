---
title: "Worth protecting"
order: 9
level: tamper-resistance
summary: "The six jobs tamper-resistant chips do well, from binding a service to one token to fighting counterfeit parts and hardware trojans, and why they are a component, not a solution."
topics: ["root of trust", "value counters", "third shift", "hardware trojans"]
takeaways:
  - "Tamper resistance gives a property that holds even when the environment around the chip cannot be trusted."
  - "Six jobs: tie processing to one token, keep a value counter, reduce trust in people, root trust, control the factory, fight fakes."
  - "The third shift is now often handled by one credential per unit shipped, and hardware trojans need golden-chip comparison."
  - "A root of trust also protects other parties against you, as Play Integrity refusing unlocked phones shows."
  - "A chip is a component, not magic pixie dust: decide what to stop first and watch the money."
---

## Six jobs a chip does well

Given everything that can go wrong, what is tamper resistance actually good for? The common thread: it gives you a security property that holds **even when the environment around the chip can't be trusted**.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 220" role="img" aria-label="A tamper-resistant chip in the middle, with six jobs around it: tie a service to one physical token, keep a value counter, reduce trust in staff, act as a root of trust for boot, control what a contract factory makes, and fight counterfeit parts.">
    <defs><marker id="sixjobs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M300 90L160 54" marker-end="url(#sixjobs-head)" />
    <path class="edge" d="M380 90V54" marker-end="url(#sixjobs-head)" />
    <path class="edge" d="M460 90L600 54" marker-end="url(#sixjobs-head)" />
    <path class="edge" d="M300 130L160 166" marker-end="url(#sixjobs-head)" />
    <path class="edge" d="M380 130V166" marker-end="url(#sixjobs-head)" />
    <path class="edge" d="M460 130L600 166" marker-end="url(#sixjobs-head)" />
    <g class="node node--ok"><rect x="1" y="10" width="220" height="42" rx="8" /><text x="111" y="31">1 one token</text></g>
    <g class="node node--ok"><rect x="270" y="10" width="220" height="42" rx="8" /><text x="380" y="31">2 value counter</text></g>
    <g class="node node--ok"><rect x="539" y="10" width="220" height="42" rx="8" /><text x="649" y="31">3 trust staff less</text></g>
    <g class="node node--call"><rect x="250" y="90" width="260" height="40" rx="8" /><text x="380" y="110">tamper-resistant chip</text></g>
    <g class="node node--ok"><rect x="1" y="168" width="220" height="42" rx="8" /><text x="111" y="189">4 root of trust</text></g>
    <g class="node node--ok"><rect x="270" y="168" width="220" height="42" rx="8" /><text x="380" y="189">5 factory control</text></g>
    <g class="node node--ok"><rect x="539" y="168" width="220" height="42" rx="8" /><text x="649" y="189">6 anti-counterfeit</text></g>
  </svg>
  <figcaption>Each job works without trusting the PC, the factory or the person holding the device</figcaption>
</figure>

| # | Job | Example | What the chip guarantees |
|---|---|---|---|
| 1 | **tie processing to one physical token** | a pay-TV card, a genuine ink cartridge | the card can be sold on a grey market, but not copied; the printer accepts any genuine cartridge, not a cheap rival |
| 2 | **keep a value counter** | postage meters, prepayment meters, cartridges that declare themselves empty | a stolen device can only vend so much |
| 3 | **reduce trust in people** | the crypto ignition key of a secure phone; ATM networks ([PINs & HSMs]({{ site.baseurl }}{% link _sec/12-05-pins-and-hsms.md %})) | "the street value of key material is zero": a thief can only pose as the owner, with the real device, until it's reported |
| 4 | **protect a root of trust** | the TPM and secure boot | malware can't persist across a reboot |
| 5 | **control the contract factory** | an FPGA holding part of the design, or a chip holding the credentials a device needs to join your service | the "third shift" can't build extra units for the grey market |
| 6 | **fight counterfeit parts** | authentication chips and the reverse-engineering tools of this section | knock-offs and planted parts can be detected |

## Notes on the newer jobs

**Root of trust.** This job needs strong software security more than strong physical protection: the attacker is malware, not a lab. The open question the book raises is whether people who want to run their own Linux must **break** the TPM or can simply **ignore** it and take on the malware risk themselves. On PCs the answer is mostly "ignore it or enrol your own keys" (see [Secure Boot]({{ site.baseurl }}{% link _modules/05-06-secure-boot.md %})).

*Update:* on phones the answer is harsher. Apps such as banking and payment apps increasingly ask Google's **Play Integrity** service for a hardware-backed verdict, and refuse to run on phones with an unlocked boot loader or a custom system. The root of trust protects you, and also protects other parties' interests against you.

**The third shift.** A contract factory runs two shifts for you and a third for itself. The old defence was to hide part of the design in an FPGA that is hard to reverse. As products come to depend on cloud services and apps, firms move to the cheaper option: each device needs a **credential** to work in your ecosystem, and you issue exactly as many credentials as units the factory ships you.

**Counterfeits and hardware trojans.** Fake parts range from cheap knock-offs that fail early to supply-chain attacks by states. The most worrying are **hardware trojans**: extra circuitry added by an overseas fab, for example logic that turns one 64-bit multiply with two specific inputs into a kill switch. Research since about 2010 has produced detection methods before and after fabrication, such as comparing the side-channel signature of a suspect chip with a **golden** reference chip. That assumes you can make the golden chip in a fab you trust.

*Update:* this worry now drives industrial policy. The US CHIPS and Science Act (2022) and the EU Chips Act (2023) fund chipmaking at home, partly so that defence and critical systems don't depend on fabs abroad.

## A component, not a solution

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="Before relying on a tamper-resistant chip, check three things in turn: is the threat it must stop named, does a break of one chip stay local instead of scaling to every device, and are the interface and the update path trustworthy. Three yes answers make the chip worth it; any no makes it security pixie dust.">
    <defs><marker id="askfirst-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 47H199" marker-end="url(#askfirst-head)" />
    <path class="edge" d="M371 47H399" marker-end="url(#askfirst-head)" />
    <path class="edge" d="M571 47H599" marker-end="url(#askfirst-head)" />
    <path class="edge" d="M86 69V99" marker-end="url(#askfirst-head)" />
    <path class="edge" d="M286 69V99" marker-end="url(#askfirst-head)" />
    <path class="edge" d="M486 69V99" marker-end="url(#askfirst-head)" />
    <text class="edge-label" x="185" y="14">yes</text>
    <text class="edge-label" x="385" y="14">yes</text>
    <text class="edge-label" x="585" y="14">yes</text>
    <text class="edge-label" x="106" y="88">no</text>
    <text class="edge-label" x="306" y="88">no</text>
    <text class="edge-label" x="506" y="88">no</text>
    <g class="node node--proc"><rect x="1" y="25" width="170" height="44" rx="8" /><text x="86" y="47">threat named?</text></g>
    <g class="node node--proc"><rect x="201" y="25" width="170" height="44" rx="8" /><text x="286" y="47">break is local?</text></g>
    <g class="node node--proc"><rect x="401" y="25" width="170" height="44" rx="8" /><text x="486" y="47">UI, updates ok?</text></g>
    <g class="node node--ok"><rect x="601" y="25" width="158" height="44" rx="8" /><text x="680" y="47">worth it</text></g>
    <g class="node node--muted"><rect x="1" y="101" width="570" height="40" rx="8" /><text x="286" y="121">pixie dust</text></g>
  </svg>
  <figcaption>Name the attack first; then check that one break doesn't open every device, and that the interface and updates can be trusted</figcaption>
</figure>

The book closes the topic with warnings:

- **The properties are subtle.** What a chip must guarantee, and what it actually does, differ in ways that are easy to miss. Tamper-resistant devices are far more often a useful **component** than a full solution.
- **One-size-fits-all mechanisms keep failing.** Security is not, in the book's phrase, "magic pixie dust" that you sprinkle on a system to make bad things stop. Work out which bad things you need to stop.
- **Watch the money.** It is easy to pay for smartcards and crypto modules that add little. Worse, the industry may have lobbied for laws or standards that **mandate** its products, so you pay whether they help or not.

> **Key idea:** tamper resistance earns its cost when it binds value or identity to one physical object, keeps counters or keys that must not be copied, or anchors trust where no party can be trusted. Decide first what you want to stop; the chip is one part of the answer.
