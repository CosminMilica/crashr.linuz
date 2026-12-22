---
title: "Sigint & attacks"
order: 2
level: info-warfare
summary: "What military communications need, how signals intelligence maps an enemy network (fingerprinting, direction finding, traffic analysis, snowball searches), and how networks are attacked: through keys and people more than codebreaking, by jamming and deception, or by destroying the nodes."
topics: ["Sigint", "direction finding", "traffic analysis", "jamming"]
takeaways:
  - "Covert and tactical links pull two ways: staying hidden needs low power, beating jamming needs high power."
  - "RF fingerprints, direction finding and traffic analysis find who and where without reading a single message."
  - "A snowball search starts from one suspect and widens through callers, dropping numbers with too many contacts."
  - "Real attacks target keys, suppliers and insiders, not the cipher's maths."
  - "Jamming only the traffic you cannot read tells the enemy which traffic you can read."
---

## What each link needs

Messengers carried orders until about 1860, then the telegraph took over, then telephone and radio. Today a commander runs tactical and strategic radio nets for voice, data and video, plus fixed links, the Internet and classified IP networks. Without them he can't see the battle or direct his forces, so every kind of link is a target, and each faces a different mix of threats:

| Link | Main threats | What it needs |
|---|---|---|
| **Fixed sites** (headquarters to government) | keys compromised by sabotage, traitors or theft more often than by cryptanalysis; forged messages; cut cables; flooding of shared capacity | strong ciphers, link encryption at a **constant bit rate** so traffic volume reveals nothing, redundant routes |
| **Covert agents** | being located by monitoring | all of the above plus **location security**: beat traffic analysis and direction finding |
| **Tactical** (headquarters to a platoon) | direction finding, jamming, deceptive messages | jam resistance and authentication |
| **Control and telemetry** (aircraft to the missile it launched) | jamming, tampering | jam resistance; ideally covertness, so the target's warning receiver isn't triggered |

The last row shows a tension that runs through this module and the next: staying covert means low power, beating jamming means high power. The usual answer is **adaptive** links that start in low-probability-of-intercept mode and raise power only when jammed.

Authenticity matters more than it used to. By the 1980s equipment could cut an enemy air controller's recorded voice into phonemes and splice it into false commands. *Update:* real-time voice cloning has been cheap since about 2023, and in March 2022 a crude deepfake video of Ukraine's president told his troops to surrender. A voice on the radio proves nothing on its own.

The goals can also be traded against each other. A radio built for East European dissidents in the early 1980s used the same bands as the BBC World Service and Voice of America, which the Soviets jammed: to find it they had to switch off their own jammers.

### Attack is a mix too

Soviet doctrine held that a full attack on military communications destroys one third physically, denies a second third by jamming, malware or deception, and lets the enemy overload the last third by pushing all his traffic through it. NATO's equivalent from the 1980s, counter-command, control and communications (**C-C3**), was first used at scale in the 1991 Gulf War. The idea is old: shoot the officer before his men.

## Mapping the network

Before you can attack a network you must map it. The costly part of signals intelligence is finding the few interesting signals in a huge mass of radio and network traffic.

| Technique | What it reveals | How |
|---|---|---|
| **Signal databases** | which stations and services use which frequencies, and how | collect every signal type for years |
| **RF fingerprinting** | which individual transmitter is sending | quirks of the hardware: the shape of the turn-on transient, the exact centre frequency, stray modulation, amplifier harmonics; declassified in the 1990s to catch cloned mobile phones, and a descendant of recognising a WW2 Morse operator by his "fist" |
| **Direction finding** (DF) | where the transmitter is | once, two stations with directional antennas triangulated, giving a spy minutes on air; modern sites compare the **time difference of arrival** (TDOA) at several receivers, so a second or so of transmission can give you away |
| **Traffic analysis** | who talks to whom, and how much | message counts by source and destination; a surge in radio traffic warned of attacks in World War 1, and late-night pizza orders at the Pentagon are a folk version ([Social leaks]({{ site.baseurl }}{% link _sec/19-06-social-leaks.md %})) |

*Update:* direction finding is no longer only for states. Commercial small-satellite constellations now locate radio emitters from orbit and sell the results, for example to track ships that switch off their transponders. In Ukraine both sides learned that **emitting gets you killed**: drone pilots are found from their control signals and shelled, and Russia blamed the deaths of many soldiers in a missile strike on Makiivka on New Year's Day 2023 on their use of mobile phones. Emission discipline is back.

### The snowball search

Traffic analysis comes into its own on public phone and Internet networks, and since 2000 it has moved from the agencies into mainstream research. The basic method is the **snowball search**: start from one suspect, take everyone she calls and everyone who calls her, drop numbers with too many contacts to analyse (banks, doctors), and repeat two or three times. Then sift the result for people already on a watch list and for numbers reached by more than one path.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 236" role="img" aria-label="A snowball search starting from Alice. Hop 1 finds her contacts Bob, Camilla and Donald, plus a bank, which is dropped because it has too many contacts. Hop 2 finds Eve, reached from both Bob and Camilla. Hop 3 finds Farquhar, reached from both Eve and Donald. Eve and Farquhar are flagged because they are reached by more than one path.">
    <text class="edge-label" x="70" y="18">suspect</text>
    <text class="edge-label" x="265" y="18">hop 1</text>
    <text class="edge-label" x="485" y="18">hop 2</text>
    <text class="edge-label" x="680" y="18">hop 3</text>
    <path class="edge" d="M130 120L200 48" />
    <path class="edge" d="M130 120L200 102" />
    <path class="edge" d="M130 120L200 156" />
    <path class="edge" d="M130 120L200 210" stroke-dasharray="5 5" />
    <path class="edge" d="M330 48L420 75" />
    <path class="edge" d="M330 102L420 75" />
    <path class="edge" d="M550 75L610 129" />
    <path class="edge" d="M330 156L610 129" />
    <text class="edge-label" x="480" y="215">too many contacts: dropped</text>
    <g class="node node--call"><rect x="10" y="102" width="120" height="36" rx="8" /><text x="70" y="120">Alice</text></g>
    <g class="node node--proc"><rect x="200" y="30" width="130" height="36" rx="8" /><text x="265" y="48">Bob</text></g>
    <g class="node node--proc"><rect x="200" y="84" width="130" height="36" rx="8" /><text x="265" y="102">Camilla</text></g>
    <g class="node node--proc"><rect x="200" y="138" width="130" height="36" rx="8" /><text x="265" y="156">Donald</text></g>
    <g class="node node--muted"><rect x="200" y="192" width="130" height="36" rx="8" /><text x="265" y="210">bank</text></g>
    <g class="node node--call"><rect x="420" y="57" width="130" height="36" rx="8" /><text x="485" y="75">Eve</text></g>
    <g class="node node--call"><rect x="610" y="111" width="140" height="36" rx="8" /><text x="680" y="129">Farquhar</text></g>
  </svg>
  <figcaption>Each hop multiplies the contacts; people reached by several paths (amber) are the first to look at</figcaption>
</figure>

After 9/11 this became a hot research area under the name **community detection**: clustering and graph-partitioning methods, such as Mark Newman's, that split a call graph into its natural groups. Reality is messier than the maths:

- People have several numbers and share others; Bob takes Alice's call at work and calls Eve from a payphone.
- A careful cell puts its signals officer in a job with too many contacts to analyse, such as a dentist's reception.
- Prepaid SIMs, hacked PBXs and end-to-end encrypted messengers such as [Signal]({{ site.baseurl }}{% link _sec/20-02-signal.md %}) break the link from number to person; IP addresses are harder still.

But anonymity takes a discipline most criminals lack. One alleged 9/11 planner was reportedly caught because his prepaid SIM came from the same Swiss batch as one used in an earlier al-Qaida operation. Location traces are covered in [Traces & graphs]({{ site.baseurl }}{% link _sec/11-04-traces-and-graphs.md %}) and anonymity networks in [Tor]({{ site.baseurl }}{% link _sec/20-03-tor.md %}).

### Collection at scale

Signals collection is far more than getting phone companies to hand over calls and bills. In 1996 Nicky Hager described **Echelon**, a Five Eyes network of fixed stations whose "dictionary" computers searched passing phone, fax and data traffic for selectors chosen by analysts: a search engine for the phone system two years before Google. The Snowden papers of 2013 showed the same idea grown onto IP networks, with over a hundred sites, bulky traffic such as video thrown away, content buffered for days and metadata for longer ([The Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %})). Fixed stations are topped up with ships, aircraft, satellites and covert sites inside other countries.

Since Snowden most Internet traffic has become encrypted (*update:* well over 90% of web page loads now use HTTPS), so agencies and police have shifted towards collecting at the **endpoints**, which is where attack begins.

## Attacking the network

### Codebreaking is the exception

Pure cryptanalysis rarely wins. Most real attacks go after the **supply and custody** of equipment and keys, or are made easy by operator mistakes:

| Route | Example |
|---|---|
| steal the key material | the US State Department code book, copied during World War 2 by the US ambassador's valet in Rome |
| exploit manufacturing errors | reused Soviet one-time pads made the Venona decrypts possible ([Ideal boxes]({{ site.baseurl }}{% link _sec/05-02-ideal-boxes.md %})) |
| own the supplier | Crypto AG, the Swiss cipher firm secretly owned by the CIA and Germany's BND |
| steal keys in bulk | GCHQ took SIM card keys from the maker Gemalto, opening millions of phones |
| exploit operator errors | the wartime attacks on Enigma |
| weaken crypto by policy | export controls and rigged standards, which the agencies call "crypto enabling" |
| recruit insiders | "Humint in support of Sigint": the Walker family sold US Navy keys to the Soviets |

The Soviets largely cancelled the USA's technical lead in Sigint by buying traitors. China's theft of the US Office of Personnel Management's files, covering almost everyone with a US security clearance, is the modern case ([China and Russia]({{ site.baseurl }}{% link _sec/02-03-china-and-russia.md %})).

### Find, jam, fool or destroy

In tactical fighting, reading the content is often not the point. The aim is to locate nodes and destroy them, or to jam them, and jamming includes **active deception**: in World War 2 German-speaking Allied controllers sent German night fighters false instructions, and each new authentication trick was followed by a way around it.

> **Note:** intelligence and operations pull against each other. Intelligence wants to keep listening; operations want to deny the enemy his link. And if you jam only the traffic you can't read, you tell the enemy which traffic you *can* read.

Strong enemy cryptography removes that dilemma: there is nothing to read, so you switch to direction finding and destruction. The options:

| | How | Trade-off |
|---|---|---|
| **Hard kill** | dig up cables, bomb exchanges (both done in the 1991 Gulf War) | permanent, but needs access or firepower |
| **Soft kill** | jamming | good for short disruptions, but expensive: it ties up kit, and the jammer itself becomes a target |

Jamming beats physical attack where the target can't be reached, as with satellites: a satellite's uplink receiver hears the whole area under its beam, so a tight beam from a hidden site with modest power can jam it.

As armies rely on civilian infrastructure, they also have to worry that DDoS attacks could act as jamming ([Floods & reflection]({{ site.baseurl }}{% link _sec/21-02-floods-and-reflection.md %})). That is one reason many countries keep separate intranets for government and military use. Attacks on control systems and other infrastructure come later in this section.

> **Key idea:** before you attack a network you map it, from transmitter fingerprints, direction finding and who-talks-to-whom; then you attack its keys and people, not its maths, or simply find the emitters and jam or destroy them. Every emission is a clue.
