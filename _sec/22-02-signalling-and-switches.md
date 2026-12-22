---
title: "Signalling & switches"
order: 2
level: phones
summary: "How phreaks hijacked in-band tones, why moving signalling out of band to SS7 made attackers become insiders, how switches got hacked, and how SS7 and Diameter access is now rented out and used to steal texts and track people."
topics: ["blue box", "SS7", "Diameter", "signalling firewall"]
takeaways:
  - "In-band signalling let a 2600 Hz tone from a blue box talk to the network; never let users write to the control channel."
  - "Out-of-band SS7 forced attackers to become insiders, and selling signalling access to SMS firms made everyone a potential insider."
  - "Break into the LAN beside a switch and you reach subscriber data and call forwarding, as Poulsen did."
  - "A signalling firewall checks plausibility, but a partner with a valid roaming agreement still passes it."
  - "Do not use SMS as a login factor if an app approval or passkey is available."
---

## In-band signalling and the blue box

Until the 1980s, exchanges controlled long-distance trunks with **in-band** signalling: tones sent down the same circuit that carried your voice. Anyone who could make a sound into the mouthpiece could talk to the network.

The best-known trick used a **2600 Hz** tone. You called a toll-free number, then played the tone, which told the far end that the line was free. The far end dropped the called party but left you holding a trunk into the exchange, where you could dial any number for free. One early phreak whistled it with perfect pitch; most used home-made tone generators called **blue boxes** (Steve Jobs and Steve Wozniak built and sold some before they built computers). Phreaking was one of the roots of hacker culture.

It also had an ideology. Phone companies were faceless monopolies that stuck innocent subscribers with the bill for stolen calls, and they were close to the security state: phreaks found switch features that let police and spies tap lines from a desk. Against that background, phreaks became counterculture heroes.

| | In-band (before SS7) | Out-of-band (SS7) |
|---|---|---|
| Control tones travel | in the voice circuit | on a separate signalling network between exchanges |
| Who can send them | any caller with a tone generator | only operators and whoever they connect |
| Cost of the fix | impossible while tones share the voice path | years of work and billions of dollars, region by region |
| Effect on attackers | outsiders could do it from a payphone | **attackers had to become insiders** |

> **Note:** the general lesson: never let data and control share a channel that the user can write to. SQL injection and prompt injection are the same mistake in software.

## Hacking the switch

Once exchanges became programmable computers, a second wave of attacks went after them. A switch typically sat on a LAN with less carefully guarded machines for maintenance and admin. Break into one of those, cross the LAN, and you could reach the switch or the subscriber databases: look up unlisted numbers, forward calls without the subscriber knowing, and much more.

| Who | What they did | Lesson |
|---|---|---|
| **Kevin Poulsen** (1985–88) | root on many Pacific Bell systems, helped by burglary; blocked all lines into a radio station's phone-in so his own call was the winning 102nd, and won a Porsche | management networks are the soft way into critical systems |
| **Kevin Mitnick** (1980s–90s) | a string of phone and computer break-ins, nearly all by **social engineering** | see [Con tricks]({{ site.baseurl }}{% link _sec/03-05-con-tricks.md %}); careless insiders are as dangerous as malicious ones |
| **insiders** | set up free calls through special numbers; two BT staff each won ten Concorde tickets from a phone-in where only one call in a thousand was meant to get through | harmless while an extra call cost nothing; serious once deregulation meant cash payments between phone companies |
| **foreign intelligence** | used switch break-ins for remote wiretaps; the NSA worried about attacks that could crash the whole network | a country that imports its exchanges must assume the supplier's government knows their holes |

The FBI's heavy pursuit of phone hackers led to claims of a cosy deal: the phone companies help with wiretaps, the Bureau chases their hackers.

## SS7 for rent

SS7 was safe only while it was a closed club of national phone companies. It isn't any more. Operators now sell signalling access to companies that send bulk SMS, for example banks' one-time codes, and through them to anyone who pays. Whoever has that access can play Poulsen's games from anywhere in the world. The classic case is stealing a text:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 206" role="img" aria-label="SMS interception through SS7. First, an attacker with SS7 access tells the victim's home network that the victim has roamed onto the attacker's network. Second, a bank sends a one-time code by SMS to the victim's home network. Third, the home network forwards the code to the attacker. The victim's phone never receives it.">
    <defs><marker id="ss7-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M598 42H464" marker-end="url(#ss7-head)" />
    <path class="edge" d="M462 62H596" marker-end="url(#ss7-head)" />
    <path class="edge" d="M152 52H298" marker-end="url(#ss7-head)" />
    <path class="edge" d="M380 74V148" stroke-dasharray="6 5" marker-end="url(#ss7-head)" />
    <text class="edge-label" x="530" y="22">1 "roamed to me"</text>
    <text class="edge-label" x="530" y="92">3 the code</text>
    <text class="edge-label" x="225" y="40">2 SMS code</text>
    <text class="edge-label" x="450" y="116">never arrives</text>
    <g class="node node--muted"><rect x="1" y="30" width="150" height="44" rx="8" /><text x="76" y="52">bank</text></g>
    <g class="node node--proc"><rect x="300" y="30" width="160" height="44" rx="8" /><text x="380" y="52">home network</text></g>
    <g class="node node--call"><rect x="600" y="30" width="159" height="44" rx="8" /><text x="679" y="52">SS7 renter</text></g>
    <g class="node node--muted"><rect x="300" y="150" width="160" height="44" rx="8" /><text x="380" y="172">victim phone</text></g>
  </svg>
  <figcaption>The home network believes a location update from any operator it has a roaming agreement with</figcaption>
</figure>

The same access can locate a phone, divert calls, or push a phone into premium-rate fraud. Known cases:

- **Bank fraud.** Criminals used SS7 to divert German bank customers' one-time codes (reported in 2017), and there was a similar case in London in 2019. More in [Account takeover]({{ site.baseurl }}{% link _sec/12-10-account-takeover.md %}).
- **Tracking.** Saudi Arabian operators were reported in 2020 to be using SS7 location requests to follow Saudi citizens in the US.

Defences, and their limits:

| Defence | What it does | Limit |
|---|---|---|
| **signalling firewall** | allow or drop messages by type, source and roaming agreement; check plausibility (a phone in Berlin can't update its location from Asia a minute later) | a partner with a valid roaming agreement passes |
| **SMS home routing** | incoming texts go through a node of the home operator, so a request reveals neither the subscriber's IMSI nor which network is serving them | only stops one kind of lookup |
| **roaming charge checks** | the victim's bill may show the fake roaming | one complaint rarely gets investigated; a thousand might get a bank to lean on the operator |
| **don't use SMS as a factor** | banks and websites move to app approval or passkeys | the bank's choice, not the user's |

The book's verdict: attacks on SS7 were once the preserve of nation states, and that is no longer the case. Banks and their SMS contractors helped open the system by paying for access.

## Since 2020

- **Still in use.** SS7 abuse continues, and 4G's replacement, **Diameter**, has the same trust model: operators believe each other. Investigations in 2023 found surveillance firms renting signalling addresses ("**global titles**") from small operators to locate targets worldwide. The GSMA's guidelines for monitoring and filtering SS7 and Diameter interconnects (FS.11 and FS.19) are widely used but unevenly applied, and in 2024 the US FCC asked carriers what they were doing about both. 5G's design for this problem comes later in this section.
- **Switches are still the prize.** In 2024 the Chinese state-linked group known as **Salt Typhoon** was found deep inside several major US carriers, with call records for huge numbers of customers and access to the systems that serve wiretap orders. It is Poulsen's attack at national scale, and it shows that a lawful-intercept interface is an attack surface (see [China and Russia]({{ site.baseurl }}{% link _sec/02-03-china-and-russia.md %}) and [Filtering]({{ site.baseurl }}{% link _sec/21-06-filtering.md %})).

> **Key idea:** moving control signals out of band ended outsider attacks and forced attackers to become insiders. Selling signalling access turned paying customers into insiders, so SS7 and Diameter now need firewalls, and anything that trusts an SMS inherits their weakness.
