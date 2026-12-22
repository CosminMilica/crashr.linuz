---
title: "Friend or foe"
order: 5
level: info-warfare
summary: "IFF as an authentication protocol under radar constraints, why coalitions still shoot their own side, and how the jammer arms race against improvised bombs taught the limits of a purely technical fix."
topics: ["IFF", "friendly fire", "arms race", "left of boom"]
takeaways:
  - "IFF is challenge-response under tiny messages, a hostile channel and silence that proves nothing."
  - "Mark XII sends a 32-bit challenge and takes a 4-bit reply (a 1-in-16 guess), so it sends a burst of 12 to 20 rounds."
  - "IFF can only prove friend: no reply means unknown, not enemy, as the 2003 Patriot shooting of a Tornado showed."
  - "Friendly fire peaks at interfaces between services and allies; the causes were economics, politics and doctrine."
  - "Jamming cut radio-triggered roadside bombs from about 70% to 10% but not casualties, because the bomb makers dropped radio."
---

## The oldest authentication problem

Armies have always needed to tell their own people from the enemy. Early answers were tests of who you are or how you behave: a word the enemy can't pronounce, or a bomber that crosses the coast at a set time and place and flies an agreed manoeuvre. Then came radio beacons that answer an interrogator, and the first lesson: anything that answers can be triggered by the enemy too, and used to find you (see [Relays & reflections]({{ site.baseurl }}{% link _sec/04-03-relays.md %})).

Jet aircraft and missiles made visual checks impossible. A fixed serial number or a "code of the day" is just a password sent in clear, so it was easy to spoof, and air forces moved to cryptographic challenge and response. An **identify-friend-or-foe** (IFF) system is a protocol with three unusual constraints:

| Constraint | Why it matters |
|---|---|
| messages must be tiny | long challenges and replies take radar time and cut the pulse rate, and with it the radar's accuracy |
| the channel is hostile | the enemy can listen, replay, reflect and relay in real time |
| silence proves nothing | a friend with a broken or switched-off transponder looks exactly like a foe |

## Mark XII: short answers, many rounds

NATO's long-serving **Mark XII** system was built around the reflection and relay attacks of the Protocols section. Its secure mode sends a 32-bit challenge and accepts a **4-bit** reply. A random guess matches one time in 16, so one round proves little; instead the interrogator sends a burst of 12 to 20 challenges and looks at all the replies together.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 200" role="img" aria-label="The interrogator sends a 32-bit challenge on a narrow beam to the aircraft's transponder. The transponder sends a 4-bit reply, which an omnidirectional receiver picks up. After 12 to 20 rounds the replies are scored: replies that cluster around the expected values mean a friend, scattered or missing replies leave the aircraft unidentified.">
    <defs><marker id="iff-mk12-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 42H293" marker-end="url(#iff-mk12-head)" />
    <path class="edge" d="M445 42H587" marker-end="url(#iff-mk12-head)" />
    <path class="edge" d="M664 64V100H370V126" marker-end="url(#iff-mk12-head)" />
    <path class="edge" d="M270 150H203" marker-end="url(#iff-mk12-head)" />
    <path class="edge" d="M470 150H537" marker-end="url(#iff-mk12-head)" />
    <text class="edge-label" x="222" y="32">32-bit challenge</text>
    <text class="edge-label" x="222" y="62">narrow beam</text>
    <text class="edge-label" x="516" y="32">4-bit reply</text>
    <text class="edge-label" x="516" y="62">heard anywhere</text>
    <text class="edge-label" x="516" y="92">repeat 12 to 20 times</text>
    <g class="node node--proc"><rect x="1" y="20" width="150" height="44" rx="8" /><text x="76" y="42">interrogator</text></g>
    <g class="node node--muted"><rect x="295" y="20" width="150" height="44" rx="8" /><text x="370" y="42">transponder</text></g>
    <g class="node node--proc"><rect x="589" y="20" width="150" height="44" rx="8" /><text x="664" y="42">omni receiver</text></g>
    <g class="node node--proc"><rect x="270" y="128" width="200" height="44" rx="8" /><text x="370" y="150">score the burst</text></g>
    <g class="node node--call"><rect x="1" y="128" width="200" height="44" rx="8" /><text x="101" y="150">scattered: unknown</text></g>
    <g class="node node--ok"><rect x="539" y="128" width="200" height="44" rx="8" /><text x="639" y="150">clustered: friend</text></g>
  </svg>
  <figcaption>Each reply is weak evidence; a burst of them is strong evidence</figcaption>
</figure>

- **Short tags, repeated.** This is the same trade as a truncated MAC: each answer is cheap to guess, but guessing a whole burst is not. The original display drew each reply offset by how far it was from the expected value, so a friend lit up the centre of the screen and a foe made noise.
- **Geometry as a security mechanism.** The challenge goes out on the narrow beam of the fire-control radar, while replies are heard from any direction. That blocks simple reflection and makes a relay through a friendly aircraft much harder to pull off.
- **Compatibility.** The modern **Mark XIIA** adds **Mode 5**, with spread-spectrum waveforms and modern cryptography; by the early 2020s it had replaced the older Mode 4 as the secure mode across NATO. Like its predecessor it also keeps the civil "squawk" modes that air traffic radar uses, which carry no authentication at all.

> **Note:** IFF can only prove "friend". A missing or wrong reply means "unknown", not "enemy". In 2003 a US Patriot battery shot down a British Tornado returning from a mission; the inquiry found the jet's IFF was probably not working and the missile system's target classification was at fault too. Design the human and automatic rules on top of IFF for the case where a friend is silent.

## Why coalitions still shoot their own

The book cites figures that friendly fire caused about 10 to 15% of casualties historically, and about 25% in the 1991 Gulf War. The risk peaks at **interfaces**: air to ground, sea to land, one service to another, one nation to another. Stopping aircraft from shooting each other is a solved problem; stopping them from hitting your own tanks, or an ally's, is not.

The hard parts were not technical:

| Layer | What went wrong |
|---|---|
| economics | interoperable IFF is a **public good** for the alliance, so each member under-invests (see [Information markets]({{ site.baseurl }}{% link _sec/08-02-information-markets.md %})) |
| industry | the US wanted an expensive high-tech system its defence firms lobbied for; European members wanted something cheaper they could build themselves |
| secrecy | one simple design, tracking units through ordinary command systems, failed because the US would not share its units' positions |
| doctrine | US doctrine relied on technological supremacy to minimise its own casualties; allies distrusted it and could not afford it |
| procurement | the Joint Tactical Radio System, meant to give all US services interoperable radios with IFF, spent somewhere between $6bn and $16bn over 15 years, by the book's account, without fielding a usable radio |

The result, in Iraq and Afghanistan, was coalition vehicles with large coloured panels painted on their roofs, and allied soldiers killed by US aircraft. The book's lesson: in hard-core IFF the protocol was the easy part. Economics, politics and doctrine decided the outcome.

## Improvised bombs: the jammer arms race

Roadside bombs became the signature weapon of the Iraq war. Many were set off by radio, so the coalition's answer was electronic: the book reports over 33,000 jammers shipped and more than $1bn spent on them in 2006 alone. Britain had decades of experience from the IRA campaign, where jammers protected VIP cars, and shared it with allies.

Two things made Iraq harder than Northern Ireland:

- **A chaotic spectrum.** Millions of civilians used unregulated phones and radios, coalition units emitted a changing mix of signals, and the book counts over 80,000 frequencies in use, tracked in about 300 mostly incompatible databases. Jammers also block your own radios, so they must be coordinated. Things improved only when hundreds of Navy electronic warfare specialists were sent to Baghdad to manage it.
- **An adaptive opponent.** Jamming worked: the share of radio-triggered bombs fell from about 70% to about 10%. But casualties did not fall, because the bomb makers simply switched to methods that use no radio at all.

The defence then spread across the whole timeline of an attack:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 170" role="img" aria-label="A timeline of an attack. Left of boom, before the explosion: hunt the bomb-making networks, which is slow and needs human sources, and jam radio links, which the attacker beats by switching methods. Right of boom, after the explosion: armour, which cut casualties per bomb, and removing crews with robots and driverless vehicles.">
    <defs><marker id="iff-boom-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="4" width="312" height="32" rx="8" />
    <rect class="band" x="448" y="4" width="312" height="32" rx="8" />
    <text class="band-label" x="16" y="20">left of boom: prevent</text>
    <text class="band-label" x="464" y="20">right of boom: survive</text>
    <path class="edge" d="M147 82H163" marker-end="url(#iff-boom-head)" />
    <path class="edge" d="M303 82H319" marker-end="url(#iff-boom-head)" />
    <path class="edge" d="M441 82H457" marker-end="url(#iff-boom-head)" />
    <path class="edge" d="M597 82H613" marker-end="url(#iff-boom-head)" />
    <g class="node node--ok"><rect x="1" y="60" width="146" height="44" rx="8" /><text x="74" y="82">hunt networks</text></g>
    <g class="node node--proc"><rect x="165" y="60" width="138" height="44" rx="8" /><text x="234" y="82">jam radio</text></g>
    <g class="node node--call"><rect x="321" y="60" width="120" height="44" rx="8" /><text x="381" y="82">boom</text></g>
    <g class="node node--proc"><rect x="459" y="60" width="138" height="44" rx="8" /><text x="528" y="82">armour</text></g>
    <g class="node node--ok"><rect x="615" y="60" width="144" height="44" rx="8" /><text x="687" y="82">remove crews</text></g>
    <text class="edge-label" x="74" y="128">slow, needs</text>
    <text class="edge-label" x="74" y="146">human sources</text>
    <text class="edge-label" x="234" y="128">beaten by</text>
    <text class="edge-label" x="234" y="146">switching</text>
    <text class="edge-label" x="528" y="128">fewer casualties</text>
    <text class="edge-label" x="528" y="146">per bomb</text>
    <text class="edge-label" x="687" y="128">robots and</text>
    <text class="edge-label" x="687" y="146">driverless</text>
  </svg>
  <figcaption>No single measure won; the defence had to work before, at and after the event</figcaption>
</figure>

- **Right of boom** paid off quickly: in 2003 almost every bomb caused a coalition casualty, by 2007 it took about four. DARPA's money for driverless military vehicles later fed the boom in civilian driver-assistance research.
- **Left of boom**, disrupting the networks that make and place bombs, is a long game built on human intelligence; Britain and Israel each spent years on it.

The pattern is familiar from every other part of this course: a defence that blocks one channel moves the attacker to the next channel, so measure success by the outcome you care about (casualties, losses), not by how well the countermeasure works on its own terms.

*Update:* the same arms race moved to cheap drones, which the book only saw coming. In the war in Ukraine both sides fly huge numbers of small drones and jam each other's control links. Each side has answered jamming in the way Iraq predicts: with links that don't use radio (drones steered through a thin optical fibre appeared at scale from 2024) and with more on-board autonomy. Jamming still matters, but as one layer, not a solution.

> **Key idea:** IFF is challenge-response under brutal bandwidth limits, and its real failures came from economics, politics and doctrine at the interfaces between services and allies. Against an adaptive opponent, every countermeasure, like the IED jammer, only moves the fight; plan defences across the whole attack timeline.
