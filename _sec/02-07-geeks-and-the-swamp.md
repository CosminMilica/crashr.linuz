---
title: "Geeks & the swamp"
order: 7
level: opponents
summary: "Researchers who find bugs and how disclosure works, then abuse: hate mobs, abuse material, bullying and intimate partner abuse."
topics: ["disclosure", "bug bounty", "harassment", "abusability"]
takeaways:
  - "Geeks are mostly on your side: coordinated disclosure, bug bounties and a security.txt file give them a way to report."
  - "Exploit brokers sell bugs to states; once an exploit is used it spreads and is eventually patched."
  - "Design for abusability as well as usability: brigading, doxxing and swatting are cheap for a mob."
  - "In intimate partner abuse the attacker knows the passwords, answers the recovery questions and has held the phone."
  - "Abuse-resistant design: devices are not personal, allow multiple accounts, alert on new logins, design for stress."
---

## Geeks

The third kind of attacker is the **researcher**: academics looking for new attacks, security firms looking for headlines at conferences like Black Hat, hobby hackers who break things the way others climb mountains, and hacktivists annoying firms they think are wicked.

| Motive | Example |
|---|---|
| curiosity and the challenge | hobby hacking, capture-the-flag |
| fame and career | papers, conference talks, new consulting clients |
| money | bug bounties; some researchers have earned over $1 million |
| irritation | breaking a lock that stops you repairing something you own |
| altruism | the book's authors reproduced attacks on chip and PIN cards to help fraud victims whose banks refused refunds |

Geeks are mostly on your side, if you let them be.

### How disclosure evolved

Researchers who reported bugs used to get legal threats, because suing was cheaper than fixing. So some posted bugs anonymously to mailing lists, and attackers used them at once. By the early 2000s the industry settled on **responsible** (now usually called **coordinated**) **disclosure**:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 160" role="img" aria-label="Coordinated disclosure: find a bug, report it privately to the vendor or a CERT, the vendor fixes it within a deadline of about 90 days, then the patch and details are published. The alternative path: sell the bug to a broker and it becomes a stockpiled exploit.">
    <defs><marker id="disc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 112H178" marker-end="url(#disc-head)" />
    <path class="edge" d="M370 112H428" marker-end="url(#disc-head)" />
    <path class="edge" d="M580 112H638" marker-end="url(#disc-head)" />
    <path class="edge" d="M61 88V32H178" marker-end="url(#disc-head)" />
    <path class="edge" d="M370 32H428" marker-end="url(#disc-head)" />
    <text class="edge-label" x="44" y="64">or</text>
    <g class="node node--muted"><rect x="1" y="90" width="120" height="44" rx="8" /><text x="61" y="112">find bug</text></g>
    <g class="node node--ok"><rect x="180" y="90" width="190" height="44" rx="8" /><text x="275" y="112">report privately</text></g>
    <g class="node node--ok"><rect x="430" y="90" width="150" height="44" rx="8" /><text x="505" y="112">vendor fixes</text></g>
    <g class="node node--ok"><rect x="640" y="90" width="119" height="44" rx="8" /><text x="699" y="112">publish</text></g>
    <g class="node node--call"><rect x="180" y="10" width="190" height="44" rx="8" /><text x="275" y="32">sell to broker</text></g>
    <g class="node node--call"><rect x="430" y="10" width="200" height="44" rx="8" /><text x="530" y="32">stockpiled exploit</text></g>
    <text class="edge-label" x="275" y="154">to vendor or CERT</text>
    <text class="edge-label" x="505" y="154">about 90 days</text>
    <text class="edge-label" x="699" y="154">then details</text>
  </svg>
  <figcaption>Coordinated disclosure gives the vendor time to fix; the other path feeds the exploit market</figcaption>
</figure>

- **Bug bounties** pay researchers to report instead of sell.
- **Exploit brokers** buy bugs to sell to governments and arms suppliers. Since Stuxnet, states compete to stockpile them. Once used, an exploit spreads, gets reverse engineered and is eventually patched.
- Some older industries still fight researchers. Volkswagen went to court to stop academics publishing weaknesses in car immobiliser keys; the paper came out anyway and the case mostly drew attention to the flaw. As software spreads into everything, the software industry's habits will spread too, and firms that hide flaws will meet a researcher or a whistleblower sooner or later.

### Since 2020

- In 2022 the US Justice Department said it would not charge good-faith security research under its main anti-hacking law.
- RFC 9116 (2022) standardised `security.txt`, a file at `/.well-known/security.txt` telling researchers where to report bugs.
- The EU Cyber Resilience Act requires makers of products with software to handle vulnerability reports, and from September 2026 to report actively exploited vulnerabilities to the authorities.

## The swamp

The fourth kind is **abuse**: offences against the person rather than against property. Some abuse scales (hate mobs, abuse material); some doesn't, but is personal and persistent (bullying, intimate partner abuse). The book's lesson for designers: think about **abusability**, not just usability.

### Hacktivism and hate campaigns

Activism moved online, from emailing politicians to triggering the Arab Spring in 2011. Since then it has spread into hate campaigns and radicalisation, some of it secretly funded by governments or parties. Activists range across a spectrum:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--3"><code> lobby </code><small>lawful</small></span>
    <span class="part part--1"><code> bots </code><small>edgy</small></span>
    <span class="part part--2"><code> brigade </code><small>harassment</small></span>
    <span class="part part--2"><code> doxx </code><small>crime</small></span>
    <span class="part part--4"><code> violence </code><small>terrorism</small></span>
  </div>
  <figcaption>From emailing legislators, to bots gaming news metrics, to mobs, doxxing and DDoS, to attacks on people</figcaption>
</figure>

| Tactic | What it is |
|---|---|
| **brigading** | hundreds of people pile on one target at once |
| **online shaming** | a flash mob forms around a viral incident and hounds one person |
| **doxxing** | publishing someone's home address, family or private files |
| **swatting** | a false emergency call that sends armed police to the target's home |

Gamergate (2014) showed the pattern: a leaderless, anonymous, constantly shifting mob, coordinated on message boards, doxxing and swatting women in the games industry. Politicians and states have since learned to stir up such mobs on purpose. Platforms respond with more and more human moderators, because software struggles to tell a joke from abuse, a conspiracy theory or foreign information warfare.

Since 2020, states also hide behind fake "hacktivist" personas that claim DDoS attacks and stunts, and the EU's Digital Services Act (fully in force since 2024) requires the largest platforms to assess and reduce systemic risks such as illegal content and disinformation.

### Child sex abuse material

Images of child sex abuse were the first thing about the Internet that governments regulated (the Budapest Convention, 2001). The book argues this area shows how *not* to regulate online harm:

| Failure | Example |
|---|---|
| forensics | the UK's Operation Ore arrested thousands of men whose card numbers were on an abuse site; many turned out to be victims of card fraud |
| takedown | slow, because only police or public bodies may handle the material; banks' private takedown contractors remove phishing sites far faster |
| weaponisation | strict-liability possession laws let attackers send such material to a target and then report them |
| law-norm gap | teenagers swapping their own photos commit serious offences, which bullies and abusers then exploit |

Since 2020: Apple proposed scanning photos on iPhones for known abuse images in 2021 and dropped the plan in 2022 after security experts warned it could be repurposed; an EU proposal that could require scanning of private messages has been debated since 2022. Police also warn of a sharp rise in **sextortion** of teenagers, and of AI-generated abuse images.

### School and workplace bullying

Bullying is a fact of life wherever people compete for rank. Surveys the book cites show that **cyberbullying is less than half of it**; verbal bullying is far more common. Research on social media and teenagers' wellbeing finds effects that are small and depend on method, and teen suicide rates did not rise in the OECD figures from 1990 to 2015. The debate has continued since: Australia banned social media accounts for under-16s from December 2025.

### Intimate partner abuse

This is the **insider threat to families**, and the book calls it one of the hardest problems in information security. Most stalking comes from former partners, and all the usual advice is backwards: the attacker knows your passwords, can answer your recovery questions and has had your phone in their hands.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 112" role="img" aria-label="Three phases of escaping an abusive partner: physical control, when the abuser has your devices and passwords; escape, the highest-risk phase that often takes many attempts; and life apart, when you must hide your location for years.">
    <defs><marker id="ipa-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M201 32H278" marker-end="url(#ipa-head)" />
    <path class="edge" d="M480 32H557" marker-end="url(#ipa-head)" />
    <g class="node node--call"><rect x="1" y="10" width="200" height="44" rx="8" /><text x="101" y="32">physical control</text></g>
    <g class="node node--call"><rect x="280" y="10" width="200" height="44" rx="8" /><text x="380" y="32">escape</text></g>
    <g class="node node--ok"><rect x="559" y="10" width="200" height="44" rx="8" /><text x="659" y="32">life apart</text></g>
    <text class="edge-label" x="101" y="80">has your devices</text>
    <text class="edge-label" x="101" y="100">and passwords</text>
    <text class="edge-label" x="380" y="80">highest risk,</text>
    <text class="edge-label" x="380" y="100">many attempts</text>
    <text class="edge-label" x="659" y="80">hide location</text>
    <text class="edge-label" x="659" y="100">for years</text>
  </svg>
  <figcaption>Each phase needs different protection; cutting the abuser off suddenly can make the abuse worse</figcaption>
</figure>

The book cites an average of about seven escape attempts before a life apart, and notes that a child's post can reveal a new school. Threats include **stalkerware** (apps sold to monitor a partner, often marketed openly for it) and the publication of **non-consensual intimate images**.

| Design rule | Why |
|---|---|
| households are not units and devices are not personal | the buyer is not the only user, and a shared device is shared with the attacker |
| support multiple accounts and private browsing | a victim needs a space the abuser cannot see |
| don't reveal that history was deleted | an abuser who notices may escalate |
| alert on new logins and unusual activity; offer 2FA | detects an abuser who knows the password |
| help victims capture evidence | needed for court, without reliving the trauma |
| design for stress | people use these features when frightened and in a hurry |

Since 2020: Apple added Safety Check (2022) to review and cut off sharing with one tap; after AirTags were used for stalking, Apple and Google added cross-platform alerts for unknown trackers travelling with you (2024); StopNCII lets victims block intimate images across platforms by sharing only a hash; and the US TAKE IT DOWN Act (2025) requires platforms to remove such images quickly once the victim asks.

> **Key idea:** researchers are opponents you want: give them a safe way to report. Abusers are the opposite: low skill, but personal knowledge, physical access or a mob. Design for abusability, remembering that the attacker may share the victim's home and devices.
