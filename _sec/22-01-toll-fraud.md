---
title: "Toll fraud"
order: 1
level: phones
summary: "Why phones matter to security, the cycle of telecoms abuse from phreaks to rogue phone companies, and the oldest attacks: cheating the meter, clip-on, cordless phones and premium-rate scams."
topics: ["toll fraud", "clip-on", "DECT", "premium rate"]
takeaways:
  - "Phones carry authentication texts, repair crews and surveillance, so a phone attack is rarely only about phones."
  - "Ask two questions: is the network compromised, or the device itself? Today the device matters more."
  - "Fake coin chimes, spoken numbers, clip-on wires and short card PINs were all abused once they were worth money."
  - "DECT cordless crypto turned out weak when reverse engineered in 2012, so assume a nearby eavesdropper can listen."
  - "A +1 number can be an expensive Caribbean call, and the biggest phone scams are often run by respectable companies."
---

## Why phones matter

Phones, the apps on them and the networks behind them now carry much of modern life:

- **The platform.** Most people reach the Internet through a smartphone, not a PC, and whole industries have moved into apps.
- **Everything else looks like a phone.** Smart speakers, cars and other connected devices often run the same platforms and share the same bugs.
- **Authentication.** Forget your password and you get a text to recover it. Whoever can steal that text may be able to spend your money (see [Account takeover]({{ site.baseurl }}{% link _sec/12-10-account-takeover.md %})).
- **Critical infrastructure.** Power companies dispatch repair crews by mobile phone. If the phone network fails a few hours after the power does, recovery stalls.
- **Policy.** Phones brought banking to the poor in developing countries, and they also make surveillance and control cheap.

## The cycle of abuse

Telecoms security has a history that keeps repeating. Each wave found defences that were too weak, for reasons of cost, culture or incentive:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 134" role="img" aria-label="Four waves of telephone abuse: phone phreaks seeking free calls, criminals evading wiretaps, premium-rate fraud at scale, and phone companies attacking customers and each other. The Internet then went through the same cycle.">
    <defs><marker id="tollf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M159 52H199" marker-end="url(#tollf-head)" />
    <path class="edge" d="M359 52H399" marker-end="url(#tollf-head)" />
    <path class="edge" d="M559 52H599" marker-end="url(#tollf-head)" />
    <path class="edge" d="M680 74V104H80V78" marker-end="url(#tollf-head)" />
    <text class="edge-label" x="80" y="16">free calls</text>
    <text class="edge-label" x="280" y="16">dodge wiretaps</text>
    <text class="edge-label" x="480" y="16">fraud at scale</text>
    <text class="edge-label" x="680" y="16">cram and slam</text>
    <text class="edge-label" x="380" y="126">then the Internet ran through the same cycle</text>
    <g class="node node--muted"><rect x="1" y="30" width="158" height="44" rx="8" /><text x="80" y="52">phreaks</text></g>
    <g class="node node--proc"><rect x="201" y="30" width="158" height="44" rx="8" /><text x="280" y="52">crooks</text></g>
    <g class="node node--call"><rect x="401" y="30" width="158" height="44" rx="8" /><text x="480" y="52">premium rate</text></g>
    <g class="node node--call"><rect x="601" y="30" width="158" height="44" rx="8" /><text x="680" y="52">rogue telcos</text></g>
  </svg>
  <figcaption>Amateurs first, then wiretap evasion, then fraud, then the operators themselves</figcaption>
</figure>

Today the two cycles have merged: phone-based fraud against banks, apps that steal personal data, and national-security arguments about who builds 5G networks.

A phone can be compromised in two broad ways:

| Question | Examples | Where |
|---|---|---|
| Is the **network** it is attached to compromised? | a wiretap, an IMSI catcher, a SIM swap that steals its network identity, signalling abuse | the first five modules of this section |
| Is the **device** itself compromised? | malware that roots the operating system, a hostile app or library | the Android and Apple modules later in this section |

Phone security used to be mostly about the first question. Now it is mostly about the second.

## Abuse is older than the phone

Before the postage stamp, the recipient paid for a letter and could refuse it after looking at it, so people wrote short messages on the covers of letters they knew would be refused. Optical telegraph operators were bribed, or watched through telescopes, so that gamblers knew race results before the bookmaker did. Laws against both failed. The pattern: each cheaper, more flexible channel brings more volume, more complexity and more abuse.

## Cheating the meter

Toll fraud, getting calls without paying for them, is over a century old:

| Attack | What it exploited | What happened |
|---|---|---|
| **Fake coin sounds** | operators listened for the chime of coins dropping in a payphone | people struck the coin box with metal tuned to the right note |
| **Someone else's number** | early operators could not see the calling number, so they asked the caller | callbacks to verify, then social engineering of the callback ("our director will take the call at home, his number is ...") |
| **Lost payphone flag** | in the UK, a brief press of the hook from a payphone reconnected you to an operator without the "payphone" warning | calls anywhere, billed to any local number |
| **Magic buttons** | coins were signalled as simple electrical pulses | students wired fake pulse buttons into union callboxes, and the union got the bill |
| **Bogus phone cards** | weak early chip-card designs | see [The chip arms race]({{ site.baseurl }}{% link _sec/18-05-chip-arms-race.md %}) |
| **Clip-on** | the exchange trusts whatever is wired to the line | a phone clipped onto a neighbour's line for expensive international calls; Norway made customer equipment authenticate to the exchange before giving dial tone |
| **Calling-card cons** | the card number was the phone number plus a 4-digit PIN | a fake "fraud department" offers to reverse charges, quotes a wrong card number, and the victim corrects it |

Clip-on also shows what happens when a company denies an attack is possible. In a case from Cramlington in England, a drug dealer apparently tapped a family's line at the street cabinet to call his couriers, saving money and dodging police surveillance at once. The phone company's doctrine was that such tapping didn't happen; an engineer's report saying the line had been tampered with was called an error, and the householder was convicted of making nuisance calls. The book regards it as a likely miscarriage of justice. The same "the system can't be wrong" stance appears in [Phantom withdrawals]({{ site.baseurl }}{% link _sec/12-06-phantom-withdrawals.md %}).

> **Note:** clip-on fraud has mostly faded because free calls over Skype, WhatsApp and the like killed the profit, not because lines got secure. Economics often fixes what engineering didn't.

### Cordless phones

Stealing dial tone from cordless phones was common enough in 1990s Paris that France Telecom admitted it. Most cheap handsets just sent a serial number to the base station. The **DECT** standard does have crypto, but it was proprietary, dates from the 1990s crypto wars, and when reverse engineered in 2012 turned out to be weak throughout: a weak block cipher for authentication, a stream cipher (a cousin of GSM's A5/1) breakable with about 2<sup>34</sup> work, poor random numbers, a man-in-the-middle attack, and a replay that collects keystream to decrypt a call recorded earlier. The DECT standards body now recommends AES, but old handsets live on. Assume a cordless phone gives no protection against a capable eavesdropper nearby.

## Premium-rate scams

When **premium-rate** numbers spread in the 1990s, crooks found every way to make people call them: pager messages, job ads, fake emergencies about relatives, "cheap" calling cards with premium access numbers. These lures were the training ground for today's phishing (see [Phishing & opsec]({{ site.baseurl }}{% link _sec/03-06-phishing.md %})).

- **Numbers that look domestic.** The +1 code covers not just the US and Canada but many Caribbean countries (+1 809, +1 345 and others), so a "US" number can be an expensive international one.
- **Advice that can't be followed.** "Don't return calls to unfamiliar numbers" is impractical, and phone companies make junk marketing calls themselves.
- **Weak regulators.** Regulators tend to say premium-rate services are too hard to police. In the late 2000s every major UK broadcaster, the BBC included, was fined over phone-in votes and competitions on shows that had often been recorded already, so the calls were futile.

The book's broader point: the biggest phone scams are often run by respectable companies, not gangsters.

## Since 2020

- **Voice scams moved up the value chain.** Criminals posing as your bank, the police or a relative now talk victims into moving money themselves, and **AI voice cloning** lets them imitate a specific person from a few seconds of audio. The US FCC ruled in 2024 that AI-generated voices in robocalls fall under its robocall rules (see [Iris, voice & more]({{ site.baseurl }}{% link _sec/17-05-iris-voice-and-more.md %})). Faked caller ID and the fight against it are covered in [PBXes & VoIP]({{ site.baseurl }}{% link _sec/22-03-pbx-and-voip.md %}).
- **Premium-rate fraud went international.** Most of the money is now in international revenue share fraud and one-ring "wangiri" calls, covered in [Rogue telcos]({{ site.baseurl }}{% link _sec/22-04-rogue-telcos.md %}).

> **Key idea:** every telephone mechanism that trusted the caller (a coin's sound, a spoken number, a wire on the line, a short PIN) was abused as soon as it was worth money. Where the phone company denied the attack, the victim paid.
