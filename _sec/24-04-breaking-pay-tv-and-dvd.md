---
title: "Breaking pay-TV and DVD"
order: 4
level: copyright-drm
summary: "How hybrid pay-TV was attacked and defended: control-word sharing, blockers, cryptanalysis, leaked master keys, ECM code and revocation trees; then DVB, card sharing, DVD's CSS and DeCSS, and Blu-ray's AACS."
topics: ["revocation tree", "card sharing", "CSS", "AACS"]
takeaways:
  - "Operators mostly send deny messages, because sending allow to five million subscribers would take over a week."
  - "Attacks skipped the cipher: share control words, block the switch-off messages, leak master keys, clone the card."
  - "Defences that worked: code in the ECM, tree revocation, hidden spare features, rapid response and the law."
  - "Card sharing relays one genuine card's control words to many viewers; only watermarks and fast blocking help."
  - "CSS shipped in a rush with a 40-bit key and a globally shared secret, which is the mistake not to repeat."
---

This module describes attack classes and why they worked, not how to carry them out.

## The control-word model

Bandwidth for messages was small, about ten ECMs a second. Sending an "allow" to each of five million subscribers would take over a week, so operators mostly sent **deny** messages: cards are assumed to be allowed, and are switched off one by one. The card computes each **control word** as a keyed hash over a sequence of ECMs, using a master key it holds:

`CW = MAC(K; ECM1, ECM2, ECM3, ECM4)`

If a subscriber stops paying, a deny message shuts their card; without the ECM stream the card can't compute control words at all. With tamper-resistant cards, only compliant devices should know K, and cards should "commit suicide on demand". What went wrong?

## Attack classes

| Attack | What it exploits | Outcome |
|---|---|---|
| **Control-word sharing** (key log) | every box gets the *same* control word for a programme, so one subscriber can record the words (a PC between card and box) and post them online; others record the scrambled video and decode it later | a nuisance only; few viewers would build the adapter |
| **Blockers** | the card is switched off by messages addressed to it; a gadget discards those messages | cancel your subscription and keep the service |
| **Cryptanalysis** | the keystream generator combined two shift registers and a multiplexer (60-bit key); a divide-and-conquer attack guesses one register and checks consistency with the other, far cheaper than guessing the whole key (the book's author found this in 1985; see [Old ciphers]({{ site.baseurl }}{% link _sec/05-01-old-ciphers.md %})) | the effort was hobbyist-scale, not mass-market |
| **Leaked master keys** | someone bought a second-hand PC, undeleted a whole subscriber management system from the disk, with master keys | enthusiasts could emulate a card in software, and even "improve" it so it ignored switch-off orders |
| **Reverse-engineering the card** | microprobing and fault attacks on the chip (see [The chip arms race]({{ site.baseurl }}{% link _sec/18-05-chip-arms-race.md %})) | commercial pirates could sell clone cards |

Hardware fixes only helped new cards, and operators did not want to issue new ones more than yearly: a card cost several dollars per subscriber and subscriptions were often under $20 a month.

## Defending a compromised system

When every secret falls within months, how do you fight back without reissuing every card? The industry's toolbox:

- **Code in the ECM.** An ECM packet whose payload is *executed* by the card. The installed base can be updated on the fly, and any computation that gives a different answer on the genuine and pirate cards (even by a timing quirk) can be fed into the MAC so that pirate cards output wrong control words.
- **Revocation by tree.** The card holds its own key and the keys of the nodes on its path up a binary tree to the master key. To revoke a leaked subscriber key, the operator sends the new master key encrypted under each *sibling* subtree along the revoked leaf's path. Everyone else can compute it; the revoked card cannot. With ten million customers that is a few dozen messages, not ten million.
- **Hidden features** and spare algorithms built in but unused, to switch on later (banknote printers do the same: see [Seals and forgers]({{ site.baseurl }}{% link _sec/16-01-seals-and-forgers.md %})).
- **Psychological traps.** One cable operator offered a free T-shirt on a phone number that honest viewers could not see, and so got a list of pirates' customers.
- **Proprietary algorithms in hardware**, so that attackers must reverse-engineer thousands of gates rather than read out code. That reduced the capable labs to a handful, many of which were then drawn into the industry's orbit by consulting contracts. The rest were watched.
- **Law.** Hunt the main commercial pirates through the courts. In the best-known case a British pirate who sold forged Sky cards through Ireland, where such cards were then not illegal, was caught after the operator's investigators proved the business was run from the UK, prosecuted privately, and tracked down again after he absconded.

<figure class="flow" style="--w: 600px">
  <svg viewBox="0 0 600 270" role="img" aria-label="A binary revocation tree. The master key sits at the top with two group keys below, each covering two subscriber keys, k1 to k4. When subscriber key k2 leaks, the operator sends the new master key encrypted under k1, the sibling of k2, and under the group key of the other half of the tree. Cards k1, k3 and k4 can compute the new master key; the card holding k2 cannot.">
    <defs><marker id="rev-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M300 54L170 96" />
    <path class="edge" d="M300 54L430 96" />
    <path class="edge" d="M170 136L100 190" />
    <path class="edge" d="M170 136L240 190" />
    <path class="edge" d="M430 136L360 190" />
    <path class="edge" d="M430 136L500 190" />
    <g class="node node--ok"><rect x="240" y="14" width="120" height="40" rx="8" /><text x="300" y="34">master KM</text></g>
    <g class="node node--proc"><rect x="110" y="96" width="120" height="40" rx="8" /><text x="170" y="116">group KG1</text></g>
    <g class="node node--proc"><rect x="370" y="96" width="120" height="40" rx="8" /><text x="430" y="116">group KG2</text></g>
    <g class="node node--proc"><rect x="60" y="190" width="80" height="40" rx="8" /><text x="100" y="210">k1</text></g>
    <g class="node node--call"><rect x="200" y="190" width="80" height="40" rx="8" /><text x="240" y="210">k2</text></g>
    <g class="node node--proc"><rect x="320" y="190" width="80" height="40" rx="8" /><text x="360" y="210">k3</text></g>
    <g class="node node--proc"><rect x="460" y="190" width="80" height="40" rx="8" /><text x="500" y="210">k4</text></g>
    <text class="edge-label" x="240" y="252">k2 leaked: send new KM under k1 and under KG2</text>
  </svg>
  <figcaption>Revoking one leaf costs about one message per level of the tree, so a few dozen for millions of subscribers</figcaption>
</figure>

(The scheme is only a tool. One still has to handle pirate cards holding several subscriber keys, and find leaked keys without breaking into every pirate card.)

### Economics of piracy

- Pirates race to market as legitimate vendors do: a 99% forgery in three weeks beats a 99.9% one in three months. Pirate cards have bugs too.
- When to strike back? Let a pirate build a large user base before you pull the plug: he will have wiped out his competitors, and switching off an established pirate destroys his credibility with more customers than an instant response. But wait too long and he will afford the resources to become a permanent problem.
- Plan *security recovery* before the break, not after.

## DVB and the digital era

**Digital Video Broadcasting** (DVB) is a family of standards for satellite, cable, terrestrial and IPTV, with free-to-air and pay variants, from 1996 on; countries switched from analog from about 2003. Conditional access stays as before: the content is encrypted digitally, and keys come from the subscriber card working on EMMs and ECMs. The content cipher is the DVB **Common Scrambling Algorithm** (CSA), which was meant to stay secret but leaked in 2002; a 2011 attack was barely practical (it needed a huge precomputed table). The cards themselves are not standardised, so each operator picks its own crypto and supplier. Most piracy has been card cloning, and operators have sued each other over alleged hacking of one another's systems.

*Update:* the dominant attack on digital pay-TV became **card sharing**: one genuine subscription's card computes control words that are relayed over the Internet to many receivers. It is the old control-word sharing attack at scale, helped by broadband, and it needs no weakness in the cipher at all. More recently, illegal **IPTV subscription** services restream channels over the Internet; they have cheap, professional-looking apps, and rights-holders for live sport describe them as their main problem. Newer DVB scrambling (an AES-based variant called CSA3 exists) addresses the old cipher but not sharing.

> **Note:** sharing the output of a legitimate decoder defeats any scheme in which the key stays the same for everyone. Defences are per-viewer watermarks (later in this section), fast key changes, and rapid blocking.

*Update: fast blocking.* For live sport, a takedown that arrives after the match is worthless, so some countries moved to blocking within minutes. Italy's **Piracy Shield** (2024) lets rights-holders report illegal streams to a platform run by the regulator AGCOM, and Internet providers must block the reported addresses and domains within about 30 minutes. Supporters say it is the only approach that works for live events; critics, including some network operators and civil-society groups, point to the risk of overblocking legitimate sites that share infrastructure with pirates. This is the censorship link the chapter began with.

## DVD: how not to do copy protection

DVD launched in 1996. Hollywood threatened to withhold films without copy protection, so the **Content Scrambling System** (CSS) was added in a rush and held up the launch. Three things went wrong:

- **Region coding**: discs were meant to play only in players of certain regions, so studios could stagger releases around the world. Buyers wanted players with the coding switched off, and each manufacturer wanted its player to be the second-least secure on the market: not the one Hollywood sued, but one that customers knew could be unlocked.
- **A weak cipher.** CSS had a 40-bit key, chosen to fit US export rules; the design was so poor that the effective strength was far lower. A Norwegian teenager, Jon Lech Johansen, reverse-engineered a licensed software player and wrote a decryptor, DeCSS (1999). Lawyers won injunctions; the code then appeared on websites abroad, T-shirts and in songs, and the attempt to suppress it made the studios look foolish. Norway prosecuted Johansen and he was acquitted on appeal in 2003.
- **The PC is an open platform.** Licensees had to obfuscate their player software, which conflicted with Linux. When PCs started shipping with DVD drives, Linux users either broke CSS or went to Windows, so it was only a matter of time.

The usual pattern followed: studios scared, copy protection quickly broken, then litigation. And then the studios made fortunes on DVDs after all. By 2008 Disney earned most of its money from DVD sales.

### Next-generation discs

HD-DVD and Blu-ray (2007) both used the **Advanced Access Content System** (AACS), which carries a tree-based revocation scheme very like the one above, so a player model whose keys leak can be blocked on new discs. Keys did leak in 2007, and revocation worked only partly because the studios could not cut off the large installed base of otherwise innocent players. HD-DVD lost the format war; both were then overtaken by broadband and cheap USB sticks.

*Update:* 4K Ultra HD Blu-ray uses the newer **AACS 2.0**. Playing such discs on a PC required Intel's SGX enclave, and Intel removed SGX from its consumer processors from about 2021, so officially supported 4K disc playback on new PCs largely vanished. Meanwhile, researchers and hobbyists have extracted enough key material, apparently via some disc drives and players, to read UHD discs with suitable hardware. Physical discs are a shrinking niche; streaming (and its own DRM) carries most of the market.

> **Key idea:** attacks on conditional access usually avoided the cipher and went for the system: share the outputs, block the messages, leak the master keys, clone the card. The defences that worked were a mix of replaceable code, revocation trees, rapid response and the law, and the one mistake not to repeat is rushing a weak, globally shared secret into millions of devices you cannot update.
