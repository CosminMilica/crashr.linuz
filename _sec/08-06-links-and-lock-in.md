---
title: "Links and lock-in"
order: 6
level: economics
summary: "Weakest link, best shot or sum of efforts: how defence adds up, and how security mechanisms get used to lock customers in."
topics: ["weakest link", "free riding", "lock-in", "DRM"]
takeaways:
  - "Weakest link gets worse as you add people, best shot invites free-riding, and sum of efforts gets better with more people."
  - "When a defence only protects its owner, attackers just need enough weak targets: outrun the other campers, not the bear."
  - "Firms with both attack and defence missions tend to stockpile vulnerabilities instead of getting them fixed."
  - "Vendors use secret formats, tying and DRM to lock customers in; adversarial interoperability, like Samba, is the countermove."
  - "When a security feature also raises the cost of leaving, ask whose interest it serves."
---

## How defence adds up

Imagine an island whose flood wall is built in sections, each kept up by one family. The island is only as safe as its **laziest** family. Compare a city defended against missiles: it is as safe as its **single best** shot. Economists (Jack Hirshleifer, then Hal Varian for information systems) found three ways that individual efforts combine into overall security:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 190" role="img" aria-label="Four people put in efforts of 3, 9, 7 and 8. Under the weakest-link model security equals the minimum, 3. Under best shot it equals the maximum, 9. Under sum of efforts it equals the total, 27.">
    <defs><marker id="links-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="1" width="220" height="36" rx="8" /><text x="111" y="19">weakest link</text></g>
    <g class="node node--proc"><rect x="270" y="1" width="220" height="36" rx="8" /><text x="380" y="19">best shot</text></g>
    <g class="node node--proc"><rect x="539" y="1" width="220" height="36" rx="8" /><text x="649" y="19">sum of efforts</text></g>
    <g class="node node--muted"><rect x="1" y="52" width="46" height="34" rx="6" /><text x="24" y="69">3</text></g>
    <g class="node node--muted"><rect x="59" y="52" width="46" height="34" rx="6" /><text x="82" y="69">9</text></g>
    <g class="node node--muted"><rect x="117" y="52" width="46" height="34" rx="6" /><text x="140" y="69">7</text></g>
    <g class="node node--muted"><rect x="175" y="52" width="46" height="34" rx="6" /><text x="198" y="69">8</text></g>
    <g class="node node--muted"><rect x="270" y="52" width="46" height="34" rx="6" /><text x="293" y="69">3</text></g>
    <g class="node node--muted"><rect x="328" y="52" width="46" height="34" rx="6" /><text x="351" y="69">9</text></g>
    <g class="node node--muted"><rect x="386" y="52" width="46" height="34" rx="6" /><text x="409" y="69">7</text></g>
    <g class="node node--muted"><rect x="444" y="52" width="46" height="34" rx="6" /><text x="467" y="69">8</text></g>
    <g class="node node--muted"><rect x="539" y="52" width="46" height="34" rx="6" /><text x="562" y="69">3</text></g>
    <g class="node node--muted"><rect x="597" y="52" width="46" height="34" rx="6" /><text x="620" y="69">9</text></g>
    <g class="node node--muted"><rect x="655" y="52" width="46" height="34" rx="6" /><text x="678" y="69">7</text></g>
    <g class="node node--muted"><rect x="713" y="52" width="46" height="34" rx="6" /><text x="736" y="69">8</text></g>
    <path class="edge" d="M111 90V136" marker-end="url(#links-head)" />
    <path class="edge" d="M380 90V136" marker-end="url(#links-head)" />
    <path class="edge" d="M649 90V136" marker-end="url(#links-head)" />
    <text class="edge-label" x="119" y="117" style="text-anchor: start">min</text>
    <text class="edge-label" x="388" y="117" style="text-anchor: start">max</text>
    <text class="edge-label" x="657" y="117" style="text-anchor: start">total</text>
    <g class="node node--call"><rect x="1" y="140" width="220" height="40" rx="8" /><text x="111" y="160">security = 3</text></g>
    <g class="node node--proc"><rect x="270" y="140" width="220" height="40" rx="8" /><text x="380" y="160">security = 9</text></g>
    <g class="node node--ok"><rect x="539" y="140" width="220" height="40" rx="8" /><text x="649" y="160">security = 27</text></g>
  </svg>
  <figcaption>Same four efforts, three very different outcomes</figcaption>
</figure>

| Model | Security depends on | In IT | Adding more people |
|---|---|---|---|
| **weakest link** | the least careful party | one careless programmer adds an exploitable bug; one unpatched server lets the attacker in | makes things **worse** |
| **best shot** | one champion | a single strong security architect; one researcher who finds the bug | others **free-ride** on the hero |
| **sum of efforts** | everyone's work added up | testing: every tester finds more bugs | makes things **better** |

Sum of efforts is the most efficient, weakest link the least. Most real security mixes all three, which explains a pattern the book points out: as software firms grow, they hire **more testers and fewer, better programmers**. By the early 2000s Microsoft had more test engineers than developers.

When each defence only protects its owner (a strong password protects your account, not mine), weakest link becomes **low-hanging fruit**: attackers do not need everyone to be weak, just enough people. Spammers guessing passwords to refill their stock of hijacked mail accounts work this way. You don't have to outrun the bear, only the other campers.

## Other models

| Model | Idea | Security lesson |
|---|---|---|
| epidemic | malware spreads like a disease | mattered most in the age of worms and floppy disks |
| timing games (FlipIt) | attacker and defender take control in turn, unseen | how often to reset keys and rebuild machines |
| network hubs | most networks hang together through a few highly connected nodes; remove them and the network splits | defend your hubs; insurgents answer repeated "decapitation" by forming cells |
| group solidarity | small, similar groups defend each other best | large mixed communities find collective defence harder |

One more structural result: an agency with both attack and defence missions (like the NSA) that can ignore the costs falling on others will **stockpile** vulnerabilities rather than get them fixed. The US now runs a formal Vulnerabilities Equities Process to decide which bugs to disclose, but the incentive is still there.

## Lock-in as a security feature

Vendors have spent billions making it hard for customers to leave and easy for competitors' customers to come over, and security mechanisms are a favourite tool:

| Era | Mechanism | Countermove |
|---|---|---|
| 1980s | secret file formats for documents and spreadsheets | reverse-engineered readers |
| 1990s | closed network protocols to keep other systems off Windows networks | Samba: **adversarial interoperability**, compatibility built without permission |
| 2000s | **tying**: printers that check cartridges are genuine; **DRM** that locks music and video to a device | third-party cartridges; law against abuse |
| 2000s | "Information Rights Management": the file's creator, not the machine's owner, controls who can read, print or forward it | resisted then; now offered in cloud mail and office suites |

The danger of rights management is a **transfer of control** over your data from you to someone else. The book's example: a firm whose switching cost is about what it pays for its office licences can move. If every protected file needs each sender's permission to migrate, switching costs explode, and so can prices.

DRM in music had an outcome the record labels did not expect. Linking music to tech platforms helped the more concentrated side, so power and money moved from the labels to Apple, Google, Amazon and Spotify. The book calls it a striking win for economic prediction: by fighting a mostly imaginary threat (file sharing), the record industry handed its profits to the computer industry. With streaming, DRM matters less; copying music and software has fallen sharply.

### Cloud lock-in

Lock-in now works at the level of **ecosystems**. You can export your data from one cloud suite, but your mail, calendar, documents and maps all live there, so moving is a chore and you pay for more storage instead. Heavily customised tools (ticketing, logging, finance systems) and whole outsourced functions lock in harder. Munich spent some 15 years moving its administration to Linux, then voted in 2017 to go back to Windows.

Since 2020 some law pushes back: the **EU Data Act** (applying since September 2025) requires cloud providers to let customers switch, and phases out switching charges by January 2027. The EU's right-to-repair rules and some US state laws also target parts that refuse to work unless paired by the maker.

> **Note:** when a security feature also raises the cost of leaving (a genuine-parts check, rights management, a proprietary key store), ask whose interest it serves before you rely on it.

> **Key idea:** security outcomes depend on how efforts combine: weakest link punishes size, sum of efforts rewards it. And security mechanisms are often shaped to lock customers in, so judge them by who ends up in control.
