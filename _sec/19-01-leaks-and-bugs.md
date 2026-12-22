---
title: "Leaks & bugs"
order: 1
level: side-channels
summary: "Side channels versus covert channels, the five families of leak, a century of emission security, and the planted bugs and sweeps that still beat most clever attacks."
topics: ["side channel", "covert channel", "emission security", "TSCM"]
takeaways:
  - "A side channel leaks by accident through a medium never meant for data; a covert channel is the same leak used on purpose."
  - "Five families: electromagnetic, between tasks on a device, CPU microarchitecture, shared physical environment and social context."
  - "Engineers underestimated some side channels while overspending on others, like NATO shielding nobody was listening to."
  - "The commonest attack plants a microphone or spyware where the secret is first spoken or typed, so look there first."
  - "Anything with a microphone and a radio is a bug someone else installed; sweeps help only if the inside is clean."
---

## Leaks nobody designed

Every device that computes also gives off energy and takes time. Some of that spills information.

| Term | Meaning |
|---|---|
| **side channel** | information leaks by accident through a medium never meant for communication: radio, power draw, timing, sound, light |
| **covert channel** | the leak is deliberate: malware or a cleared insider signals out through such a medium (see [Where MLS breaks]({{ site.baseurl }}{% link _sec/09-07-where-mls-breaks.md %})) |
| **compromising emanation** | an electromagnetic signal, conducted or radiated, that carries the data being processed |
| **emission security** (Emsec) | stopping attacks that use those emanations; the military calls the radiated kind **Tempest** |

The book sorts side channels into five families. Three or four of them have each cost billions of dollars:

| Family | Example | What it cost |
|---|---|---|
| **electromagnetic** | reading a screen or a cipher machine from its radio emissions | NATO spent billions a year on shielding from the 1960s; after the Cold War it turned out that usually nobody had been listening |
| **between tasks on one device** | power and timing leaks from a smartcard's crypto | differential power analysis (1998) held up bank smartcards for two or three years |
| **CPU microarchitecture** | Spectre and Meltdown (2018): one process reads another's secrets through the cache | patches, slowdowns and redesigned CPUs across the whole industry |
| **shared physical environment** | a phone app hears your taps; a laser "speaks" to a smart speaker through a window | so far mostly research, but the number of attacks keeps growing |
| **shared social context** | spotting one person in an "anonymous" dataset from their location history | scandals, bad policy and a long fight over medical data |

The lesson the book draws: engineers have underestimated some side channels for years while spending far too much against others. You need the basics to tell which is which.

## A century of emission security

Emsec sits next to electromagnetic compatibility (EMC) and radio interference (RFI), which disrupt systems by accident, and to electromagnetic pulse weapons, which disrupt them on purpose. The book covers those in its chapter on electronic warfare.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="Timeline of side-channel milestones. 1914: field telephones in the trenches leak to the enemy. 1952: a bug hidden in a carved Great Seal is found in the US ambassador's residence in Moscow. 1960: British scientists read the French embassy's cipher traffic from a faint plaintext echo. 1985: Wim van Eck shows how to rebuild a screen's picture from its radio emissions. 1996: timing attacks on public-key crypto. 1998: differential power analysis. 2018: Spectre and Meltdown.">
    <path class="edge" d="M3 125H757" />
    <path class="edge" d="M86 80V125" />
    <path class="edge" d="M278 80V125" />
    <path class="edge" d="M470 80V125" />
    <path class="edge" d="M662 80V125" />
    <path class="edge" d="M182 125V170" />
    <path class="edge" d="M374 125V170" />
    <path class="edge" d="M566 125V170" />
    <g class="node node--call"><rect x="4" y="20" width="164" height="60" rx="8" /><text x="86" y="40">1914</text><text x="86" y="62">trench phones</text></g>
    <g class="node node--muted"><rect x="100" y="170" width="164" height="60" rx="8" /><text x="182" y="190">1952</text><text x="182" y="212">Great Seal bug</text></g>
    <g class="node node--call"><rect x="196" y="20" width="164" height="60" rx="8" /><text x="278" y="40">1960</text><text x="278" y="62">French cipher</text></g>
    <g class="node node--call"><rect x="292" y="170" width="164" height="60" rx="8" /><text x="374" y="190">1985</text><text x="374" y="212">van Eck paper</text></g>
    <g class="node node--proc"><rect x="388" y="20" width="164" height="60" rx="8" /><text x="470" y="40">1996</text><text x="470" y="62">timing attacks</text></g>
    <g class="node node--proc"><rect x="484" y="170" width="164" height="60" rx="8" /><text x="566" y="190">1998</text><text x="566" y="212">power analysis</text></g>
    <g class="node node--proc"><rect x="580" y="20" width="164" height="60" rx="8" /><text x="662" y="40">2018</text><text x="662" y="62">Spectre</text></g>
  </svg>
  <figcaption>Amber: electromagnetic leaks, long a secret military field. Blue: leaks inside chips and CPUs, studied in the open. Grey: a planted bug</figcaption>
</figure>

- **Crosstalk** between telephone wires was known in the 19th century; twisting the pairs fixed it.
- **World War I.** Field telephones used the earth as the return wire to save weight. Earth leakage carried both sides' calls, so listening posts sprang up, and by 1916 earth return was banned within about 3,000 yards of the front.
- **World War II and the 1950s.** A Bell mixer that added one-time tape to telegraph traffic was found to leak plaintext into the ciphertext. The US and UK spent the 1950s quietening their own cipher machines.
- **1960.** Asked to spy on the French embassy, British scientists noticed a faint plaintext echo riding on its enciphered traffic, and built kit to read it. The story only came out in 1987.
- **The 1960s to 2000.** NATO wrote secret Tempest standards, the US and UK gave allies partial advice so they could keep spying on them, and the Soviets exploited everyone. The standards stayed classified until about 2000.
- **1985.** Wim van Eck published how to rebuild a monitor's picture at a distance with a modified TV set, and the topic went public (next module).

## Bugs beat clever physics

The book stresses that the commonest attacks on the spectrum don't use accidental emissions at all. The attacker plants a listening device, or compromises the target's own phone or laptop. Most secrets start life as **speech or keystrokes**; catch them there, and later encryption doesn't help.

| Device | How it works | Limits and lessons |
|---|---|---|
| **radio microphone** | a cheap transmitter stuck under a table | battery life: days to weeks, range of a few hundred metres |
| **mains or line powered bug** | draws power from the wall, a phone line or a keyboard cable; may look like an adaptor | runs for ever; modern ones are custom mobile phones that listen when called |
| **passive cavity** | "the Thing": a carved Great Seal given to the US ambassador in Moscow in 1946, found in 1952, that resonated and re-radiated speech only when lit by microwaves from outside | no battery, no electronics to find while it is dark |
| **equipment implant** | in 1984, 16 bugged IBM Selectric typewriters were found in the US embassy in Moscow; each stored keystrokes and sent them in bursts | trust in the supply chain and in who handles the kit |
| **laser microphone** | a laser on a window pane picks up the glass vibrating with speech | needs line of sight |
| **spyware ("creepware")** | software on the target's phone, planted remotely, by a controlling partner, or as a condition of a job | probably now most surveillance worldwide |

*Update:* mercenary spyware sold to governments is now well documented. The 2021 Pegasus Project reporting traced NSO Group's zero-click phone exploits to journalists, activists and officials; the US put NSO on its trade blacklist that year, and Apple added **Lockdown Mode** (2022) to shrink the attack surface for people at risk.

## Sweeping for bugs

**Technical surveillance countermeasures** (TSCM) is the craft of finding planted devices:

| Tool or measure | What it does | Where it fails |
|---|---|---|
| **sweep receiver** | sweeps the band from about 10 kHz up to 3 GHz, over and over, looking for signals nobody can explain | bugs that talk like ordinary mobile phones, or burst briefly |
| **nonlinear junction detector** | sends a weak signal and listens for harmonics made by any transistor or diode | useless when the bug hides inside legitimate electronics; some bugs are built not to re-radiate |
| **breaking line of sight** | trees, curtains, angled glass | often impractical |
| **traffic analysis** | spots hidden Wi-Fi cameras by their traffic patterns | only finds networked devices |
| **shielded room**, **SCIF** | acoustic and often electromagnetic shielding, regular sweeps, phones left outside | building it is hard: the US abandoned a new Moscow embassy building riddled with microphones, and MI5 rebuilt much of a new headquarters (about $50m) over a contractor's past IRA links |

Shielding only helps if what is inside is clean: Russian diplomats were reported to have picked up conversations in unshielded US SCIFs by hacking officials' phones.

> **Note:** the "Internet of Things" is also an Internet of Targets. Anything with a microphone and a radio is a bug someone else installed for you: the NSA banned Furby toys from its buildings because they repeat what they hear, and Germany banned the Cayla doll in 2017 because strangers could listen to and talk to a child through it. Smart speakers, TVs and phones belong on the same list.

> **Key idea:** a side channel is a leak through a medium nobody meant to use for data; a covert channel is the same leak used on purpose. Before worrying about exotic emissions, make sure nobody has simply planted a microphone or spyware where the secret is first spoken or typed.
