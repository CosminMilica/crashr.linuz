---
title: "Prepaid tokens"
order: 2
level: metering
summary: "Pay in one place, spend in another: why tokens must not be forgeable at scale, and how the STS electricity meter ties each token to one meter and one use."
topics: ["prepayment", "STS", "key diversification", "ghost vendors"]
takeaways:
  - "The goal is to stop forgery at scale, not every cheat; most people cheat only once someone industrialises it."
  - "Offline checks with one master key everywhere mean one stolen terminal lets tokens be sold forever."
  - "STS ties a token to one meter with a key derived from its ID, and to one use with a token identifier."
  - "A 20-digit token holds about 66 bits, so the meter instruction must be tiny and mostly encrypted."
  - "Ghost vendors were beaten by moving to central vending, because any key left in a field device can walk away."
---

## Pay here, use there

Many systems take your money at one point and let you spend it somewhere else, through a **token**: a magic number, a ticket with a magnetic stripe, a QR code in an app, a rechargeable chip card. Bus tickets, ski passes, photocopier cards and laundry tokens all work this way.

The goal is rarely to stop every cheat. It is to stop **forgery at scale**:

| Option | Gain | Cost |
|---|---|---|
| every token unique, every device online | replays and copies are caught at once | fragile: no signal or a dead data centre stops the bus, the ski lift, the washing machine |
| offline checks with one master key everywhere | works anywhere | steal one terminal, extract the key, sell tokens forever |
| offline checks with a key per device | works anywhere, a stolen device leaks little | key management gets harder |

Petty fraud is always possible: people jump subway barriers, and a meter can be bypassed with a piece of wire. Most people don't cheat unless someone **industrialises** it and makes it look safe. So keep petty fraud a little inconvenient, and make large-scale forgery impossible.

## Prepayment electricity

Households without credit buy gas and electricity through **prepayment meters**. Coin meters cost too much to empty, so token meters replaced them. The push came from developing countries, above all South Africa, where electrifying the townships after 1994 meant serving millions of homes with no address and no credit record. Indonesia, much of Africa, Asia and Latin America followed, and in a typical rich country about one household in ten prepays, often because of debt.

The customer buys a token at a shop, an ATM, by phone or online. In South Africa it is usually a **20-digit number** to type into the meter's keypad. The token is an instruction, encrypted for one meter, such as "meter 12345: add 50 kWh". When credit runs out, the meter cuts the supply. Engineering tokens can also change tariffs or clear tamper flags.

Prepayment also saves energy: where most meters are prepaid, households use noticeably less (the book says up to 10% less), because the cost is visible.

The book's main example is the **Standard Transfer Specification (STS)**, now the international standard IEC 62055-41. By the end of 2019 it ran on about 68 million meters in nearly 100 countries.

## How STS works

The requirements are short: tokens can't be forged, a real token works in one meter only, and only once. Two design choices deliver that:

- **One meter per token.** Each meter has its own key, derived from its ID: K<sub>ID</sub> = {ID}K<sub>V</sub>, where K<sub>V</sub> is the **vend key** held by the vending side. This is the same key diversification as the garage tokens in [Challenge & response]({{ site.baseurl }}{% link _sec/04-02-challenge-response.md %}): opening one meter reveals one meter's key.
- **One use per token.** Each token carries a **token identifier (TID)**, its issue time in minutes. The meter remembers recent TIDs and rejects repeats.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="The customer pays at a vending station and gives the meter number. The vending station derives the meter key K ID from the vend key and encrypts the credit and a token identifier into a 20-digit token. The customer types the token into meter 12345, which decrypts it with its own key and checks that the token identifier is new before adding credit.">
    <defs><marker id="sts-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 42H258" marker-end="url(#sts-head)" />
    <path class="edge" d="M470 42H598" marker-end="url(#sts-head)" />
    <path class="edge" d="M679 64V144" marker-end="url(#sts-head)" />
    <path class="edge" d="M600 168H492" marker-end="url(#sts-head)" />
    <path class="edge" d="M270 168H153" marker-end="url(#sts-head)" />
    <path class="edge" d="M365 64V84" />
    <text class="edge-label" x="195" y="32">pays, meter ID</text>
    <text class="edge-label" x="532" y="32">{kWh, TID}K<tspan baseline-shift="sub" font-size="10">ID</tspan></text>
    <text class="edge-label" x="718" y="108">typed in</text>
    <text class="edge-label" x="546" y="158">own key</text>
    <text class="edge-label" x="211" y="158">TID new?</text>
    <g class="node node--muted"><rect x="1" y="20" width="130" height="44" rx="8" /><text x="66" y="42">customer</text></g>
    <g class="node node--proc"><rect x="260" y="20" width="210" height="44" rx="8" /><text x="365" y="42">vending station</text></g>
    <g class="node node--muted"><rect x="265" y="84" width="200" height="34" rx="8" /><text x="365" y="101">K<tspan baseline-shift="sub" font-size="11">ID</tspan> = {ID}K<tspan baseline-shift="sub" font-size="11">V</tspan></text></g>
    <g class="node node--call"><rect x="600" y="20" width="158" height="44" rx="8" /><text x="679" y="42">20-digit token</text></g>
    <g class="node node--proc"><rect x="600" y="146" width="158" height="44" rx="8" /><text x="679" y="168">meter 12345</text></g>
    <g class="node node--proc"><rect x="272" y="146" width="218" height="44" rx="8" /><text x="381" y="168">decrypt + check</text></g>
    <g class="node node--ok"><rect x="1" y="146" width="150" height="44" rx="8" /><text x="76" y="168">credit added</text></g>
  </svg>
  <figcaption>The token is useless in any other meter, and useless twice in this one</figcaption>
</figure>

Everything must fit in 20 decimal digits, about 66 bits. A standard credit token packs them like this; all but the class bits are encrypted under the meter's key:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>class</code><small>2 bits, clear</small></span>
    <span class="part part--plain"><code>sub</code><small>4</small></span>
    <span class="part part--plain"><code>rnd</code><small>4</small></span>
    <span class="part part--2"><code>TID</code><small>24: minutes</small></span>
    <span class="part part--1"><code>amount</code><small>16</small></span>
    <span class="part part--3"><code>CRC</code><small>16: check</small></span>
  </div>
  <figcaption>66 bits: a token type, a 64-bit encrypted block with the issue time, the credit and a checksum</figcaption>
</figure>

The 24-bit TID matters later: it counts minutes from a fixed base date, and 2<sup>24</sup> minutes is only about 32 years (see [Meters gone wrong]({{ site.baseurl }}{% link _sec/14-03-meters-gone-wrong.md %})).

## From local shops to a central server

A per-neighbourhood vend key works while everyone buys locally. Real life broke that:

1. **Roaming.** Commuters wanted to buy tokens near work, and in deregulated markets meters moved between power companies. Protocols were added to pass a meter's key to another vending station and settlement data back, much like ATM networks.
2. **Online vending (2007).** A central server holds all vend keys in a hardware security module and sells tokens over the Internet, by phone and through thousands of shops and ATMs.
3. **Statistical balancing.** A feeder meter supplying about 30 houses is compared with token sales to those houses. Theft of power shows up as a gap, but hoarded tokens and sloppy readings make the signal noisy: good for leads and for checking the books, not for proof.

## Ghost vendors

Stolen vending machines went into business against the utility, selling valid tokens: **ghost vendors**. Shutting one down means re-keying every meter it can serve.

| Defence | How it works |
|---|---|
| credit counter in the vending chip | the security chip holding the keys also holds a credit balance; each sale lowers it, and only a reload code sent after cash is banked raises it again |
| centralisation | offline vending machines replaced by online points that fetch each token from the central service in real time |

The first is an accounting rule enforced by a value counter at the point of sale, not by a ledger at head office. The second won, because it also removes the cost of managing resellers.

> **Key idea:** tie every token to one device with a diversified key and to one use with a serial or time stamp, then design out forgery at scale. In the end that meant central vending, because any key left in a field device can walk away.
