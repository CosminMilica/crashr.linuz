---
title: "Games & sharing"
order: 6
level: copyright-drm
summary: "Cheating in online games and the anti-cheat arms race, peer-to-peer file sharing from Napster to BitTorrent and shadow libraries, and how chip-design owners police overrun production and counterfeit parts."
topics: ["anti-cheat", "peer-to-peer", "shadow libraries", "counterfeit chips"]
takeaways:
  - "Never trust the client: a cheat is whatever the client can do that the server did not intend."
  - "Wall hacks work because the server sends positions it should have culled; send only what the player may see."
  - "Anti-cheat keeps going lower, to kernel drivers and DMA hardware cheats, and a kernel driver is itself a big attack surface."
  - "P2P systems died at their single point: Napster's index was a server, so a court order ended it."
  - "Rights enforcement drifts to the one party you can trust: the server, the index, or a per-unit chip identity."
---

## Games: from copy protection to cheating

Games drove home computers, consoles and graphics hardware, and they were the first big market for copy protection. Consoles were sold cheap and paid for by cartridges and accessories (see [Accessory control]({{ site.baseurl }}{% link _sec/24-08-policy-and-accessories.md %})). Once games moved online the economics changed. The important logic runs on the **server**, the client can be given away, and the remaining question is **fairness**: can one player get an unfair edge? The perception of cheating is almost as damaging to a game as the reality.

| Kind of cheat | What it exploits | Typical defence |
|---|---|---|
| **collusion**, outside the game (a side channel with a partner, as in bridge) | the game can't see other channels | statistical analysis after the event, referees, tournaments with identical deals |
| **denial of service on opponents** (for-hire floods against rival players) | players' home connections | the DDoS defences of [Floods & reflection]({{ site.baseurl }}{% link _sec/21-02-floods-and-reflection.md %}); banning |
| **game-physics quirks** ("neo-tactics", artificial lag) | latency compensation: the client predicts, and the slower player may gain an edge | server-side lag compensation limits, penalising the lagger |
| **aim assistance** (aimbots) | code that reads the game state and shoots for you, or helps you aim | detect the hook; look at statistics of the player's behaviour |
| **wall hacks and radar** | the server sends positions of players you shouldn't see, and trusts the client to hide them | **send only what the player may see** (visibility culling on the server) |

The lesson is the one you know from web security: **never trust the client**. A cheat is whatever the client can do that the server did not intend. Wherever the server must send information for latency or smoothness, a modified client can use it.

## The anti-cheat arms race

Defenders have layered up:

1. **Client scanners**, from PunkBuster (2000) to Valve's anti-cheat on Steam: use antivirus-style signatures to find known cheat tools hooking the game or its drivers.
2. **Server analytics**: flag players whose accuracy, reaction times or movement are statistically impossible; ban in waves, so cheat makers can't tell which behaviour was caught.
3. **Kernel-level anti-cheat**: if cheats run in the kernel, the guard must too. Riot's **Vanguard** (launched with Valorant in 2020), Easy Anti-Cheat and BattlEye all load drivers that see all processes and memory.
4. **Hardware root of trust**: some games now ask for Secure Boot and a TPM, so the guard can know the machine booted a clean system.

The attackers' answer to each layer is to go one level lower. *Update:* **hardware cheats** now exist: a second computer or a PCIe card that reads the game's memory by **DMA**, or a device that mimics a mouse or reads the screen and feeds it to a model. No driver on the game PC can see them, so defenders turn to IOMMU/DMA protection, device allow-lists and server-side behaviour analysis.

Kernel anti-cheat carries its own risks:

- **A big attack surface.** A driver written by a game company runs with the highest privilege. A bug in it is a local privilege escalation, and cheat makers and real attackers have both abused vulnerable signed drivers.
- **Privacy.** The book leaves as an open question what these systems collect from your PC, where it is sent and whether that is legal or reasonable.
- **Systemic failure.** Kernel code that updates quickly can take the machine down: see the July 2024 CrowdStrike outage in [Inside malware]({{ site.baseurl }}{% link _sec/21-05-inside-malware.md %}).
- **Platform exclusion.** Guards that need a particular OS or hardware lock out Linux users and some virtual machines. The same pressure as with [rings and enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %}): the machine is trusted only if you accept the vendor's configuration of it.

## Peer-to-peer sharing

From the late 1990s, broadband and CD drives made **file sharing** the main way music moved online. The tactics and counter-tactics are a lesson in **where a system has a single point to attack**:

| System | Design | What killed or hurt it |
|---|---|---|
| **Napster** (1999) | a central **index**, files on users' machines | the index is a server: a court order in 2001 shut it down |
| **Gnutella, Freenet, Kazaa** | no central node (ideas borrowed from censorship-resistant systems) | lawsuits against **users** instead of operators |
| **BitTorrent** | trackers and later distributed hash tables; each file's swarm is open | enforcers join the swarm and list the addresses they see |

The book's own contribution here is the **Eternity Service**: a design for long-term storage that splits files into encrypted fragments across many hosts so that nobody can tell what they hold, motivated by a remailer shut down after a copyright claim over leaked documents. The same idea of "no single party who can be ordered to remove it" runs through [Tor]({{ site.baseurl }}{% link _sec/20-03-tor.md %}).

The industry's enforcement toolbox:

- **Walk the network**: run a modified peer, contact everyone, collect addresses.
- **Mass litigation**: tens of thousands of cases in the 2000s, usually settled for a small payment; a few went to verdicts with large damages.
- **Spoofing and poisoning**: spam the network with damaged files; possibly flood users (legal in some places, not in others).
- **Network tricks by ISPs**: forged TCP reset packets to cut BitTorrent sessions were alleged against one US cable company, raising the question of whether an ISP is a law-enforcement agency.
- **"Copyright trolls"**: law firms send demand letters to household account holders. The book notes this depends on local procedure law (it saw it in Sweden), not on technology.

> **Note:** one lesson from a leaked mailbox of a "file-sharing mitigation" contractor in 2007: its business model, charging thousands of dollars per album per month for attacks on millions of P2P users, became public when an employee's forwarded Gmail account was compromised.

### Since 2020: BitTorrent and shadow libraries

- **BitTorrent** is still used, now as a general file-distribution tool (software images, game patches, research datasets) as much as for piracy. Most casual infringement has moved to **streaming**: illegal IPTV services and streaming sites.
- **Shadow libraries** hold books and papers. In 2022 US authorities seized domains of **Z-Library** and charged two of its alleged operators; the site came back through Tor and new domain names. **Sci-Hub**, which serves scientific papers, lost default judgments to publishers in the US (from 2017) and faces cases in India and elsewhere, and is blocked in many countries. As with Napster, taking down names and domains slows a service but doesn't remove it; the content and the demand are still there.
- **AI training data** has become the new copyright fight: rights holders sue AI developers over books, images and music used for training, including copies obtained from shadow libraries. Courts have reached differing results so far, and the law is unsettled.

## Hardware design rights

Chip-design firms (Arm is the model) licence **designs**, and the buyers turn them into chips, either **ASICs** or bitstreams loaded into **FPGAs**. The IP owner is paid per unit, so the question is whether the count is honest.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 170" role="img" aria-label="Three parties in a chain: the IP owner licenses a design for 100,000 units to a product company, which gives it to a factory. The factory builds 200,000. The IP owner and the product company each suspect the other, and the factory can cheat either one.">
    <defs><marker id="hwip-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 40H259" marker-end="url(#hwip-head)" />
    <path class="edge" d="M441 40H519" marker-end="url(#hwip-head)" />
    <path class="edge" d="M610 62V108" marker-end="url(#hwip-head)" stroke-dasharray="6 5" />
    <text class="edge-label" x="220" y="30">licence</text>
    <text class="edge-label" x="480" y="30">design</text>
    <text class="edge-label" x="650" y="90">+100k</text>
    <g class="node node--proc"><rect x="1" y="18" width="180" height="44" rx="8" /><text x="91" y="40">IP owner</text></g>
    <g class="node node--proc"><rect x="261" y="18" width="180" height="44" rx="8" /><text x="351" y="40">product firm</text></g>
    <g class="node node--call"><rect x="521" y="18" width="178" height="44" rx="8" /><text x="610" y="40">factory</text></g>
    <g class="node node--muted"><rect x="451" y="110" width="248" height="44" rx="8" /><text x="575" y="132">grey-market units</text></g>
  </svg>
  <figcaption>Either the product firm or the factory (or both) can build more units than were licensed, and each can blame the other</figcaption>
</figure>

There are two problems, and fixing one can make the other worse:

| Problem | Example | Tools | Catch |
|---|---|---|---|
| **overrun production** | 100,000 licences paid, 200,000 products sold | encrypted FPGA bitstreams, per-unit personalisation and serial numbers after manufacture | personalising units to stop the factory also makes it harder to prove to the IP owner how many exist |
| **is the circuit in this product?** | a licensed filter used undeclared in a cheaper model | buy samples and measure power and timing, or build the block to emit a recognisable pattern in its power trace | chip design tools are inside the trust boundary; customers must be able to debug designs |

Some owners therefore **license their best designs only to large firms**, which disadvantages startups. The measurement tools are the [side channels]({{ site.baseurl }}{% link _sec/19-03-timing-and-power.md %}) of section 19, used for forensics instead of attack (and by the military to look for hardware Trojans; see [Worth protecting]({{ site.baseurl }}{% link _sec/18-09-worth-protecting.md %}) for the third shift and Trojans).

*Update:* **counterfeit and recycled chips** are the other side of the same coin. Parts pulled from scrap, relabelled with a faster speed grade or a newer date code, or cloned outright, enter supply chains when genuine parts are scarce (the 2021-22 shortage made it worse). A US Senate investigation found them in military equipment around 2012. Defences are procurement discipline (buy only from authorised distributors), inspection (X-ray, decapping, electrical tests), and parts with on-chip authentication or unique identities from a [PUF]({{ site.baseurl }}{% link _sec/18-06-randomness-and-pufs.md %}).

> **Key idea:** whoever controls the client or the factory is the attacker, so rights enforcement keeps drifting to the one party you can trust: the server in games, the index in P2P (which is why it was the first thing sued), and a per-unit identity on a chip.
