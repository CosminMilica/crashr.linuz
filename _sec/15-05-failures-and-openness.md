---
title: "Failures & openness"
order: 5
level: nuclear-command
summary: "Accidents, cyber attacks on the systems around the weapons, AI and false alarms, the subliminal channel found in a treaty protocol, and why most of this was published."
topics: ["false alarms", "NC3", "subliminal channels", "Kerckhoffs"]
takeaways:
  - "Nuclear systems have ordinary bugs and blunders; accident and decay are bigger risks than forging a command."
  - "Cyber risk sits around the unforgeable channel: false warning (Petrov 1983), warning sensors, shared networks and people."
  - "Any signature using a fresh random value can carry a subliminal channel, because the signer can retry until the bits fit."
  - "Publish the design, keep the keys: public review is worth more than what an opponent learns from it."
---

## Same bugs, bigger stakes

Despite the money spent, nuclear control and safety systems suffer from the same design bugs, implementation blunders and careless operations as any other system.

## Accidents and decay

The main risk may simply be an **accident**. Chernobyl (1986) and Fukushima (2011) both reached level 7, the top of the international scale for nuclear events, and there have been many smaller ones. Decay around the weapons and materials is a security problem too:

| Where | What went wrong |
|---|---|
| **Sellafield**, UK, holder of the world's largest civil plutonium stock | forged waste records, hidden leaks, altered entry passes, reported sabotage, and few thefts ever solved; the clean-up is expected to take about a century. In 2024 its operator pleaded guilty to years of cyber-security failings and was fined |
| **UK defence nuclear programme** | a 2018 parliamentary report found crumbling facilities, weak contractors, low morale, delays and old submarines awaiting disposal, some still fuelled |
| **Russia after 1991** | guarding collapsed: fissile material appeared on the black market and whistleblowers were prosecuted |
| **Zaporizhzhia**, Ukraine | since March 2022 Europe's largest nuclear power plant has been occupied by Russian forces, with IAEA staff on site since September 2022: the first operating plant on a front line |

## Cyber attacks on the system around the bomb

PALs and one-time codes can make the **command channel itself** close to impossible to forge. That doesn't make the whole system safe:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 96" role="img" aria-label="The chain from detection to weapon: early-warning sensors, analysts and screens, leaders deciding in minutes, orders sent to forces, and the weapon protected by a PAL. Only the last link is strongly hardened. The earlier links face false alarms, misreading, time pressure, and jamming or denial of service.">
    <defs><marker id="nc3-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 32H153" marker-end="url(#nc3-head)" />
    <path class="edge" d="M275 32H308" marker-end="url(#nc3-head)" />
    <path class="edge" d="M430 32H463" marker-end="url(#nc3-head)" />
    <path class="edge" d="M585 32H618" marker-end="url(#nc3-head)" />
    <text class="edge-label" x="61" y="84">false alarms</text>
    <text class="edge-label" x="216" y="84">misreading</text>
    <text class="edge-label" x="371" y="84">minutes</text>
    <text class="edge-label" x="526" y="84">jamming, DoS</text>
    <text class="edge-label" x="681" y="84">crypto + PAL</text>
    <g class="node node--call"><rect x="2" y="6" width="118" height="52" rx="8" /><text x="61" y="23">early</text><text x="61" y="42">warning</text></g>
    <g class="node node--call"><rect x="157" y="6" width="118" height="52" rx="8" /><text x="216" y="23">analysts</text><text x="216" y="42">screens</text></g>
    <g class="node node--call"><rect x="312" y="6" width="118" height="52" rx="8" /><text x="371" y="23">leaders</text><text x="371" y="42">decide</text></g>
    <g class="node node--call"><rect x="467" y="6" width="118" height="52" rx="8" /><text x="526" y="23">orders</text><text x="526" y="42">sent</text></g>
    <g class="node node--ok"><rect x="622" y="6" width="116" height="52" rx="8" /><text x="680" y="23">weapon</text><text x="680" y="42">(PAL)</text></g>
  </svg>
  <figcaption>Hardening the weapon doesn't help if the decision to use it rests on a false picture</figcaption>
</figure>

| Risk | Example or concern |
|---|---|
| **denial of service** on command links | the 2018 US Nuclear Posture Review counted significant non-nuclear strategic attacks, which could include cyber attacks on command and control, among the extreme cases where nuclear use might be considered |
| **false warning** | in 1983 a new Soviet early-warning system reported five US missiles inbound. The duty officer, Stanislav Petrov, judged that a real attack would not use only five, and held off until it was confirmed false. The US had false alarms of its own in 1979–80 |
| **attacks on ISR** (intelligence, surveillance, reconnaissance) | the satellites that spot launches and detect explosions also carry orders |
| **entanglement** | if conventional and nuclear forces share command networks, a "conventional" cyber attack can look like the start of a nuclear one |
| **external dependencies** | networks, the power grid, contractors |
| **people** | key officials can be undermined, for example by making them look incompetent |
| **overconfidence** | a state that believes its cyber edge "has the drop on" a rival may take risks; the book reports hearing exactly that from a senior official |

A 2018 Nuclear Threat Initiative report concluded that the main risk is **use through false warning or miscalculation**, and that technical cyber-security alone can't remove it. Stuxnet showed the threat is real: in 2009–10 malware written by the US and Israel made centrifuges at Iran's Natanz enrichment plant speed up and slow down until about a thousand of them broke (see [Five Eyes]({{ site.baseurl }}{% link _sec/02-02-five-eyes.md %})). Many states that hold weapons-usable material or run reactors still have weak cyber-security rules, and energy firms tend to invest only when regulators make them. In 2019 the US National Security Commission on AI added a new worry: AI that can find and track forces once thought invulnerable would weaken deterrence itself.

### Since the book

- **Modernisation.** The US is rebuilding its nuclear command, control and communications (**NC3**) together with new missiles, submarines and bombers. The old system had its charms: until 2019 one of its systems still used 8-inch floppy disks, which officials noted also made it hard to hack. Moving to modern digital, networked kit adds capability and attack surface at the same time.
- **AI in the decision chain.** The book worried about AI "creeping into the command chain". The 2022 US Nuclear Posture Review committed to keeping a **human in the loop** for all decisions to use nuclear weapons, and in November 2024 the US and Chinese presidents jointly affirmed that humans, not AI, should keep control over the decision to use them. AI used for warning and analysis is still a live debate: it can speed up exactly the false-alarm path that Petrov stopped.

## A hidden channel in a signature

The most interesting technical failure was found in a treaty proposal. Under President Carter, the US planned to protect its missiles by moving **100 missiles among 1,000 silos** with trucks that hid whether they carried one. The Soviets would have to destroy all 1,000 silos to be sure. To verify the count, each silo would hold a Soviet sensor that signed **one bit** (missile or no missile) and sent it to Moscow through a US relay. Any extra bits would be a disaster: just 10 bits identify one silo out of 1,000.

The flaw was in the signature. DSA, and every signature scheme that uses a fresh random number `k`, lets the signer try one `k` after another until the signature happens to contain the bits it wants to leak. The signature still checks out, so the relay sees nothing wrong. This is a **subliminal channel**:

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 150" role="img" aria-label="The silo sensor has one bit to report. It picks a random k and signs. It checks whether the signature happens to contain the hidden bits it wants to leak; if not, it tries a new k. When they match, the signature goes to the US relay, which finds it valid and passes it on, and Moscow reads the hidden silo number.">
    <defs><marker id="sub-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M120 66H153" marker-end="url(#sub-head)" />
    <path class="edge" d="M275 66H308" marker-end="url(#sub-head)" />
    <path class="edge" d="M430 66H463" marker-end="url(#sub-head)" />
    <path class="edge" d="M585 66H618" marker-end="url(#sub-head)" />
    <path class="edge" d="M371 40V18H216V36" marker-end="url(#sub-head)" />
    <text class="edge-label" x="294" y="12">no: new k</text>
    <text class="edge-label" x="447" y="56">yes</text>
    <text class="edge-label" x="61" y="124">1 bit to send</text>
    <text class="edge-label" x="216" y="124">fresh k</text>
    <text class="edge-label" x="371" y="124">e.g. 10 bits</text>
    <text class="edge-label" x="526" y="124">signature OK</text>
    <text class="edge-label" x="681" y="124">reads silo</text>
    <g class="node node--proc"><rect x="2" y="40" width="118" height="52" rx="8" /><text x="61" y="57">silo</text><text x="61" y="76">sensor</text></g>
    <g class="node node--proc"><rect x="157" y="40" width="118" height="52" rx="8" /><text x="216" y="57">pick k</text><text x="216" y="76">and sign</text></g>
    <g class="node node--call"><rect x="312" y="40" width="118" height="52" rx="8" /><text x="371" y="57">hidden</text><text x="371" y="76">bits?</text></g>
    <g class="node node--muted"><rect x="467" y="40" width="118" height="52" rx="8" /><text x="526" y="57">US</text><text x="526" y="76">relay</text></g>
    <g class="node node--call"><rect x="622" y="40" width="116" height="52" rx="8" /><text x="680" y="66">Moscow</text></g>
  </svg>
  <figcaption>A valid signature can carry bits the verifier can't see</figcaption>
</figure>

The "missile shell game" was never built. Later arms control used **random sampling** instead (the other side names some silos, which are opened for inspection), and after the Cold War, on-site inspectors and observation flights. The flights' treaty, Open Skies, has since lost both the US (2020) and Russia (2021).

Subliminal channels matter wherever a signature is a data carrier, for example hiding a health record or a criminal conviction in the signature on an ID card. The fix is a signature with **no free choices**: the book suggests RSA. Today that means classic PKCS #1 v1.5 RSA signatures, which the verifier can recompute exactly. RSA-PSS, ECDSA and Schnorr signatures all use a random value. Ed25519 and RFC 6979 ECDSA compute it from the key and message, but a verifier without the private key can't check that, so a cheating signer can still use the channel. The same discovery feeds into copyright marking and steganography.

## Secrecy or openness?

Nuclear history swung between extremes. Before the war, physicists shared ideas freely. After the "atomic spies" leaked bomb designs to the Soviet Union, US law declared atomic knowledge **born classified**: any idea about nuclear weapons was secret from the moment you had it, whoever you were, which sat uneasily with free speech. Things relaxed as people worked out what actually needed protecting.

| Usually published | Usually kept secret |
|---|---|
| authentication codes, secret sharing, subliminal channels (public from the early 1980s) | details that help sabotage, such as which building houses the alarm response force |
| the general design of PALs and command systems | codes, keys and their handling |
| command-and-control technology offered to other states, even potential rivals | specific weaknesses of specific sites |

The reasoning:

- **Ask who gains.** A former head of US nuclear security asked who would steal high-temperature plutonium data: rivals already had it, and others couldn't use it.
- **Review beats obscurity.** Since the early 1980s the core ideas have been published at scientific conferences, and the benefit of public review has proved greater than what an opponent learns from knowing the broad design.
- **Others' safety is your safety.** It is better for a rival nuclear state to have sound command and control than to risk one of its weapons being used by a rogue mid-level officer.

That is **Kerckhoffs' principle** again: a system's security should rest on its key, not on its design staying hidden. The book argues the lesson was not learned elsewhere: after 9/11 several governments restricted research and teaching in microbiology, and leading virologists warned that the real threat was natural disease, which needs a large, open public-health community. The COVID-19 pandemic made their point.

> **Key idea:** the command channel can be made almost unforgeable, but the sensors, networks and people around it can't, and that is where accidents, false alarms and cyber attacks bite. Publish the design and keep the keys: public review is worth more than the little an opponent learns from it.
