---
title: "Four opponents"
order: 1
level: opponents
summary: "Spies, crooks, geeks and the swamp: who attacks systems, why, and what each one can do."
topics: ["threat model", "motive", "capability"]
takeaways:
  - "Before designing defences, ask who would attack, why, what they can do, and how that will change."
  - "Opponents are sorted by motive, because motive predicts behaviour better than technique: spies, crooks, geeks, the swamp."
  - "Crooks are the threat almost everyone faces, so plan backups, payment controls and incident response."
  - "Spies tools do not stay with spies: leaked NSA exploits powered WannaCry and NotPetya in 2017."
  - "Geeks mostly help if you give them a way to report bugs; the swamp means designing for abusability, not just usability."
---

## Know your enemy first

You can make one component, such as a cipher, strong against every sensible attacker. You cannot do that for a whole real system and still have it do useful work at a sane cost. So the first step on any new problem is to ask who is likely to attack it:

| Question | Why it matters |
|---|---|
| Who would want to? | decides which attacks are worth defending against |
| What is their motive? | money, politics, curiosity and grudges lead to very different attacks |
| What can they do? | a teenager, a crime gang and a national agency have very different budgets |
| How sure are you? | a wrong guess about the opponent breaks the whole design |
| How will it change? | systems live for years; the opponents and their tools change in that time |

The book sorts opponents by **motive**, because motive predicts behaviour better than technique: spies and crooks often use the same phishing email, but they want different things from you afterwards.

## The four kinds

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 250" role="img" aria-label="Four kinds of opponent point at your system: spies for reasons of state, crooks for money, geeks for curiosity, fame and bounties, and the swamp for grudges, hate and control.">
    <defs><marker id="four-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M240 56L298 101" marker-end="url(#four-head)" />
    <path class="edge" d="M240 194L298 149" marker-end="url(#four-head)" />
    <path class="edge" d="M480 56L422 101" marker-end="url(#four-head)" />
    <path class="edge" d="M480 194L422 149" marker-end="url(#four-head)" />
    <g class="node node--call"><rect x="10" y="10" width="230" height="64" rx="8" /><text x="125" y="31">spies</text></g>
    <g class="node node--call"><rect x="10" y="176" width="230" height="64" rx="8" /><text x="125" y="197">crooks</text></g>
    <g class="node node--call"><rect x="480" y="10" width="230" height="64" rx="8" /><text x="595" y="31">geeks</text></g>
    <g class="node node--call"><rect x="480" y="176" width="230" height="64" rx="8" /><text x="595" y="197">the swamp</text></g>
    <text class="edge-label" x="125" y="60">reasons of state</text>
    <text class="edge-label" x="125" y="226">money</text>
    <text class="edge-label" x="595" y="60">curiosity, fame, bounties</text>
    <text class="edge-label" x="595" y="226">grudge, hate, control</text>
    <g class="node node--proc"><rect x="270" y="103" width="180" height="44" rx="8" /><text x="360" y="125">your system</text></g>
  </svg>
  <figcaption>Four kinds of opponent, sorted by what they want</figcaption>
</figure>

| Opponent | Who | Capability | Typical techniques | What it means for you |
|---|---|---|---|---|
| **Spies** | intelligence agencies, military cyber units, their contractors and the firms that sell them tools | the highest: bulk collection, zero-days, supply-chain access, legal power over firms in their country | bulk interception, spear-phishing admins, implants, supply-chain tampering, weakening crypto | most firms are not the target, but their tools leak to crooks, and you may be a stepping stone to someone who is |
| **Crooks** | organised cybercrime, from botnet herders to ransomware crews, plus dishonest insiders and firms | industrial: specialised roles, rented tooling, scale | phishing, credential stuffing, malware, ransomware, payment fraud | the threat almost everyone faces; plan backups, payment controls and incident response |
| **Geeks** | academics, security firms, bug hunters, hobby hackers | high skill, little money, often well organised | reverse engineering, fuzzing, public disclosure | mostly helpful: give them a way to report bugs and fix what they find |
| **The&nbsp;swamp** | bullies, stalkers, abusive partners, hate mobs, activists | low skill, but often physical access, personal knowledge or a crowd | harassment, doxxing, account takeover with guessed answers, stalkerware | design for abusability as well as usability |

The big platforms face all four. Most firms and people face only some of them, but you need the whole picture to help a client choose which ones belong in their threat model.

> **Note:** spies' tools do not stay with spies. Leaked NSA exploits powered the WannaCry and NotPetya worms in 2017, and commercial spyware built for governments has been used against journalists and lawyers. Even if no agency cares about you, its weapons may reach you second hand.

## How the picture got here

| Period | What changed |
|---|---|
| 1960s to 1980s | few real enemies outside banks and the military; students hacking for fun |
| late 1980s | PC viruses, then the Internet worm of 1988 |
| 1990s | everyone gets online: spam, the first DDoS attacks, card fraud in the dotcom boom |
| mid-2000s | **underground markets** let criminals specialise, scale and go global |
| 2000s | governments build systems to collect and index the Internet at scale |
| 2010s | social networks bring everyone, including bullies, stalkers and trolls, online |
| 2020s | ransomware becomes the main crime threat to organisations; states pre-position in infrastructure and buy commercial spyware |

The book argues that the landscape had stabilised by 2020 and that we know a lot about it, thanks to whistleblowers, leaks and crime research. The categories have held up since; what grew is the scale of ransomware, state activity against infrastructure and the market for mercenary spyware. The rest of this section takes each kind of opponent in turn.

> **Key idea:** before designing defences, name your likely opponents by motive, estimate what they can do, and expect that to change. Spies, crooks, geeks and the swamp want different things and attack differently.
