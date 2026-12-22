---
title: "The chip arms race"
order: 5
level: tamper-resistance
summary: "Thirty years of attacks on smartcards and the defences they forced: protocol and voltage tricks, probing, fault injection, sensor meshes and ion beams, power analysis, lasers through the back of the chip, and direct memory readout."
topics: ["probing", "fault injection", "power analysis", "semi-invasive attacks"]
takeaways:
  - "Satellite TV paid for real chip security; before about 1995 cards relied on obscurity and scarce test tools."
  - "Cheap tricks came first: blocking messages, starving VPP, clock games; defend by paying before trying, with the counter first."
  - "Faults are a whole attack class: linearisation, test-mode bypass, and one wrong RSA-CRT bit that lets you factor the key."
  - "Defences met probes, ion-beam mesh repair, power analysis, lasers and memory readout; each answer was cheaper than the last."
  - "Attacks are invasive, semi-invasive or non-invasive; no chip stays secret forever, so make a break costly and worth only one card."
---

## Who paid for security

In the 1980s smartcard vendors argued that cards were secure because the machines needed to make them cost millions. Industry insiders later admitted that no customer paid for serious security until about 1995: the cards relied on their tiny size, secret designs and the scarcity of chip testing tools. While cards were mostly SIMs that didn't matter, because hacking your own SIM only lets you charge calls to your own account.

**Satellite TV** changed that. One broadcast covers a continent, but operators bought film rights country by country, so they sold cards only in some countries and a black market appeared elsewhere. When popular shows were suddenly encrypted in 1993, many keen students went looking for holes, and some countries (Ireland; Canada until 2002) had no law against selling forged cards, so pirates traded openly. Fraud followed quickly: in 1995 a cloned card used for Portuguese farmers' fuel rebates was reported to have cost about $30m.

What followed was a thirty-year race between attackers and chip makers:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 240" role="img" aria-label="Timeline of attacks on smartcards. Early 1990s: pay-TV blockers. Through the 1990s: tricks with the programming voltage and the clock. Mid-1990s: probing the bus. 1995: chip makers answer with an on-chip sensor mesh. 1998: power analysis. 2002: fault injection with light. 2010: Flash bumping. 2016: reading Flash directly with an electron microscope.">
    <path class="edge" d="M3 125H757" />
    <path class="edge" d="M86 80V125" />
    <path class="edge" d="M254 80V125" />
    <path class="edge" d="M422 80V125" />
    <path class="edge" d="M590 80V125" />
    <path class="edge" d="M170 125V170" />
    <path class="edge" d="M338 125V170" />
    <path class="edge" d="M506 125V170" />
    <path class="edge" d="M674 125V170" />
    <g class="node node--call"><rect x="4" y="20" width="164" height="60" rx="8" /><text x="86" y="40">early 1990s</text><text x="86" y="62">pay-TV blockers</text></g>
    <g class="node node--call"><rect x="88" y="170" width="164" height="60" rx="8" /><text x="170" y="190">1990s</text><text x="170" y="212">VPP and clock</text></g>
    <g class="node node--call"><rect x="172" y="20" width="164" height="60" rx="8" /><text x="254" y="40">mid-1990s</text><text x="254" y="62">bus probing</text></g>
    <g class="node node--ok"><rect x="256" y="170" width="164" height="60" rx="8" /><text x="338" y="190">1995</text><text x="338" y="212">on-chip mesh</text></g>
    <g class="node node--call"><rect x="340" y="20" width="164" height="60" rx="8" /><text x="422" y="40">1998</text><text x="422" y="62">power analysis</text></g>
    <g class="node node--call"><rect x="424" y="170" width="164" height="60" rx="8" /><text x="506" y="190">2002</text><text x="506" y="212">light faults</text></g>
    <g class="node node--call"><rect x="508" y="20" width="164" height="60" rx="8" /><text x="590" y="40">2010</text><text x="590" y="62">Flash bumping</text></g>
    <g class="node node--call"><rect x="592" y="170" width="164" height="60" rx="8" /><text x="674" y="190">2016</text><text x="674" y="212">SEM Flash read</text></g>
  </svg>
  <figcaption>Amber: new classes of attack. Teal: the sensor mesh, the defence that forced attackers to rent ion beams</figcaption>
</figure>

## Cheap tricks first

The first hacks needed no lab at all:

- **Blockers.** Some pay-TV cards could decrypt every channel, and the operator sent over-the-air messages to switch off the ones you hadn't paid for. A small device between card and decoder threw those messages away: cancel your subscription, keep the service. German phone cards fell to similar homemade cards.
- **Starving the card.** Early cards took the voltage needed to write EEPROM (**VPP**) from a separate contact. Cover it with tape and the card can't decrement its value counter: some payphone cards gave unlimited units. Generating VPP on the chip fixed that, until attackers learned to kill the on-chip voltage pump with a laser shot.
- **Playing with the clock.** The reader supplies the clock, so attackers slowed it to read voltages with a scanning electron microscope, or reset the card and ran it for 1, then 2, then 3 cycles to single-step the program. One card even left old secrets in RAM after a reset. Clock-frequency detectors and later internal clocks followed, but cheap readers' wobbly clocks caused false alarms, the same trade-off as burglar alarms.

If an attacker can stop a write, a careless PIN check can be retried forever. So defensive code **pays before it tries**:

```
counter = counter - 1            # charge the attempt first
if counter < 0: block the card
read the PIN and compare it
if it matches: counter = counter + 1   # refund only on success
```

Cut the power at any point and the attempt is already counted.

## Opening the chip

Once the easy holes were closed, pirates went **invasive**. A drop of fuming nitric acid removes the epoxy; a second-hand **probing station** (a microscope with micromanipulators that land fine needles on the chip, sometimes with a laser to cut through the glass passivation layer) does the rest. The usual target is the **bus**: a recording of its traffic is a trace of the program, and with unprotected AES or RSA, one bus line is enough to rebuild the key. (A once-recommended practice of checksumming all memory at reset handed the attacker a full listing on the bus.)

The pay-TV industry's first answer was to hide several keys and algorithms in each card and switch to unused ones over the air whenever pirate cards appeared. That cost pirates' customers their service for a while, until Oliver Kömmerling's **memory linearisation**: damage the instruction decoder (a grounded needle on one control line, or a laser shot on one bus line on some CPUs) so the processor can't jump and simply steps through all of memory, putting every byte on the bus. With more care, the attacker can choose which instructions run, an early cousin of return-oriented programming (see [Exploit patterns]({{ site.baseurl }}{% link _sec/06-08-exploit-patterns.md %})). Watchdog timers that reset the chip unless the program keeps feeding them are one defence.

### Faults are a whole attack class

Linearisation is a **fault attack**: make the chip compute wrongly, then exploit the result. Faults can come from probes, voltage glitches, light or radiation, and they have many targets:

- **test circuits**: the factory self-test that reads out all memory is disabled by blowing a fuse, but the fuse can be bridged with two needles, the disable bit flipped, or the test password found;
- **crypto**: one wrong bit in an RSA signature computed with the Chinese remainder trick lets the attacker factor the key (see [RSA & Diffie-Hellman]({{ site.baseurl }}{% link _sec/05-06-rsa-and-diffie-hellman.md %})), and the same works with a CPU whose multiplier errs for a single input pair.

So check critical results before releasing them, and think about what error messages reveal.

### Hardware crypto and reverse engineering

Next the industry moved crypto into hardware, forcing pirates to rebuild circuits rather than copy software. The first version put it on a separate chip inside the card, which worked out the video key and passed it to the CPU: pirates tapped the wire between them. On-chip crypto of a few thousand gates can be traced by hand from photographs; bigger, deeper chips need the layers etched away one by one, each photographed with an electron microscope, and software to rebuild the circuit. By the late 1990s pirates were hiring the commercial labs that do this for patent cases and lawful accessory compatibility work; the scarce resource is now skilled people, not tools.

## Meshes and ion beams

In 1995 ST introduced a **sensor mesh**: a serpentine wire in the top metal layer, checked at power-up; any break or short wipes the keys. Holding the line at the right voltage with a needle can fool a simple mesh, so vendors added several lines carrying live signals that must be repaired, not just bridged, if cut.

The repair tool is the **focused ion beam** (FIB) workstation: like an electron microscope but firing ions, it can image, mill holes and deposit conductors or insulators with precision of tens of nanometres. Physics and materials labs have them, and the book notes they rent for about a hundred dollars an hour. With an unpowered chip, the attacker drills through the mesh to the target line, insulates the hole, fills a narrower hole with metal and lays a contact pad on top for a needle, or disables a whole section of mesh. Hard coatings such as silicon carbide slow the work down, but only slow it.

## Power analysis

In 1998 Paul Kocher announced **differential power analysis** (DPA): instructions and data change the current a chip draws, and good statistics over many traces pull out the key. He also showed **timing attacks**: if a crypto operation takes a key-dependent number of cycles, the time leaks the key. Vendors had known since the 1980s this was possible in theory, yet once tested, every card then on sale fell to it, and the industry stalled for a couple of years while countermeasures (masking, noise, balanced hardware) were developed. The details are in the Side channels section later in the course.

This gave the field its vocabulary:

| Class | Touches the chip? | Example | Attacker needs |
|---|---|---|---|
| **invasive** | breaks through the passivation layer | probing, FIB edits | the device and a lab |
| **semi-invasive** | removes the package, not the passivation | light and laser attacks | the device and a microscope |
| **non-invasive, local** | no | power analysis, glitching | the device |
| **non-invasive, remote** | no | timing attacks | network access only |

## Attacks with light

Shrinking features made needles ever harder to use, so attacks moved to **light**. In 2002 Sergei Skorobogatov and the author mounted a photographic flashgun on a microscope and flipped chosen transistors by ionising the silicon: for example toggling the flip-flop holding a microcontroller's read protection. With a laser instead of a flashgun, faults could be aimed precisely in both space and time. A laser also **reads**: a transistor that is off draws extra current when lit, so scanning the laser maps which transistors are on, and reads out flip-flops and RAM. They called this middle ground **semi-invasive**.

By the mid-2000s the front of the chip was blocked by seven or more metal layers, and **glue logic** (randomly placed and routed gates) turned recognisable blocks into a sea of gates. The windows left were the **memory** and the **back of the chip**:

- **rear-side attacks** use an infrared laser, to which silicon is transparent, through a chip thinned to a few microns. **Optical fault injection** this way is now a standard part of security testing and still works on 28 nm silicon.
- **Flash bumping** (2010): secure Flash only offered a "verify" operation, not a readout, but forcing the verify logic's bus lines into known states with a laser leaks the data a few bits at a time, the way lock bumping forces pins (see [Metal keys]({{ site.baseurl }}{% link _sec/13-03-metal-keys.md %})).
- **Direct Flash readout** (2016): Courbon, Skorobogatov and Woods used a modern electron microscope in passive voltage contrast mode, through the back of the chip, to read the charge in each Flash or EEPROM cell. A whole chip's memory comes out with only a handful of bit errors.

Once memory can be read wholesale, the remaining work is understanding it: the instruction set, how memory is encrypted, and so on. The book cites Chinese labs that reverse engineer chips for about 30 cents a gate, so a 100,000-gate smartcard becomes a working simulator for about $30,000, useful for planning FIB edits, finding side channels and fuzzing. After that, cloning each further card costs only the memory extraction.

## Software still counts

A smartcard is a computer, so ordinary bugs apply: an over-long command can overwrite the stack. As early as 1996 the Mondex payment card had a formally verified operating system, yet in 2019 the **Simjacker** attack used crafted SMS messages to make a forgotten browser app on many SIM cards report the phone's location, and it was exploited by a surveillance company working for governments.

## The race on one page

| Attack | What it needs | Defence |
|---|---|---|
| blocking messages to the card | a cheap interposer | a card that stops working without fresh, authenticated entitlements |
| starving VPP, glitching power | tape; a programmable power supply | on-chip voltage pump, voltage sensors, pay-before-try counters |
| clock tricks | a programmable reader | frequency detectors, internal clock, wipe RAM on reset |
| bus probing | acid, a probing station | many keys switched over the air; then meshes and encrypted buses |
| memory linearisation, test-mode faults | one needle or laser shot | watchdogs, test circuits that can't be revived |
| RSA and other crypto faults | one glitch at the right moment | verify results before output |
| circuit reverse engineering | delayering and imaging, now rentable | glue logic, large gate counts |
| FIB through the mesh | an ion beam, rented by the hour | active meshes with live signals, hard coatings |
| power and timing analysis | an oscilloscope and statistics | masking, noise, constant-time hardware |
| laser faults and optical probing, front or rear | a microscope and a laser | light sensors, redundant logic, fault checks |
| Flash bumping, SEM memory readout | a laser; a modern SEM and great sample preparation | memory encryption, unique keys per chip |
| software bugs | a long command, a crafted SMS | small verified code, input checks, updates |

*Update:* since the book, secure chips have moved to about 40 nm processes, and fault injection has become cheap: open-source boards for voltage and clock glitching, and affordable electromagnetic fault injectors, are standard lab kit. Products built on ordinary microcontrollers rather than secure chips keep falling: in 2020, for example, Kraken's security lab pulled the seed out of Trezor hardware wallets by voltage glitching their general-purpose chip in minutes, given physical access. Wallets that keep the seed in a certified secure element generally resist this kind of attack better.

> **Key idea:** every smartcard defence was answered by a cheaper attack: protocol tricks, then probes, faults, power analysis, lasers and electron microscopes. A chip can't stay secret forever; good design makes a break costly, slow, and worth only one card.
