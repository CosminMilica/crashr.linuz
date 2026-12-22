---
title: "Failure models"
order: 3
level: distributed-systems
summary: "Fault, error and failure; crash versus Byzantine faults and the 3t+1 rule; what redundancy costs; and what resilience is for."
topics: ["availability", "Byzantine fault", "fail-stop", "redundancy"]
takeaways:
  - "Availability and recovery take most real security budgets, more than integrity and far more than encryption."
  - "A fault causes an error that can become a failure; availability is about MTBF over MTBF plus MTTR."
  - "Parts that stop need 2f+1 replicas, parts that lie (Byzantine) need 3f+1, or signed messages."
  - "Wrong answers are worse than no answers, so design parts to fail-stop."
  - "Redundancy costs complexity and confidentiality (every copy is another place to steal), and is no cure for poor design."
---

## Availability is most of the job

Research papers on security have mostly been about confidentiality, then integrity; availability was nearly ignored. Real budgets run the other way. A bank or a search engine spends far more on **availability and recovery** (spare sites, redundant networks) than on integrity (code review, internal audit), and far more on integrity than on encryption. Burglar alarms, electronic warfare and DDoS protection are all, at heart, about availability. The book argues that fault tolerance and recovery are often the core of a security engineer's work.

Classical fault tolerance rests on **redundancy**, backed by logs and locking. It gets much harder when an attacker targets those very mechanisms.

## Fault, error, failure

Three words with precise meanings:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 120" role="img" aria-label="A fault, such as a defect, may cause an error, which is a wrong internal state. An error may lead to a failure, where the system's behaviour deviates from its specification. Resilience answers each stage with fault detection, error recovery and failure recovery.">
    <defs><marker id="fail-chain-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M202 38H278" marker-end="url(#fail-chain-head)" />
    <path class="edge" d="M481 38H557" marker-end="url(#fail-chain-head)" />
    <text class="edge-label" x="240" y="28">causes</text>
    <text class="edge-label" x="519" y="28">leads to</text>
    <g class="node node--muted"><rect x="1" y="10" width="200" height="56" rx="8" /><text x="101" y="28">fault</text><text x="101" y="48">a defect</text></g>
    <g class="node node--call"><rect x="280" y="10" width="200" height="56" rx="8" /><text x="380" y="28">error</text><text x="380" y="48">wrong state</text></g>
    <g class="node node--call"><rect x="559" y="10" width="200" height="56" rx="8" /><text x="659" y="28">failure</text><text x="659" y="48">wrong behaviour</text></g>
    <text class="edge-label" x="101" y="96">detect faults</text>
    <text class="edge-label" x="380" y="96">recover errors</text>
    <text class="edge-label" x="659" y="96">recover service</text>
  </svg>
  <figcaption>Resilience can step in at each stage, before a fault becomes a failure users see</figcaption>
</figure>

| Term | Meaning |
|---|---|
| **fault** | a defect: a bad chip, a bug, a cut cable, a bribed insider |
| **error** | the incorrect state a fault causes |
| **failure** | the system's behaviour departs from its specification |
| **MTBF** | mean time between failures: how long it usually runs |
| **MTTR** | mean time to repair: how long it usually stays down |
| **availability** | about MTBF / (MTBF + MTTR): you raise it by failing less often *or* recovering faster |

## Failure models

To choose resilience you must know what kind of failure to expect. The key split is between parts that **stop** and parts that **lie**:

| Model | A faulty part... | To tolerate f faulty parts | Used in |
|---|---|---|---|
| **crash / fail-stop** | stops, and others can tell | 2f + 1 replicas for consensus | Paxos, Raft (etcd, ZooKeeper, Consul) |
| **omission / timing** | drops or delays messages | similar, with timeouts | most network protocols |
| **Byzantine** | does anything: lies, sends different stories to different peers, colludes | 3f + 1 replicas | PBFT, proof-of-stake blockchains |

### The Byzantine generals

The name comes from a puzzle by Lamport, Shostak and Pease. Several generals besiege a city and must agree to attack or retreat; some are traitors. Couriers are reliable, so messages arrive intact, but a traitor can tell each colleague something different. With three generals and one traitor, the loyal ones can't work out who is lying:

<figure class="flow" style="--w: 640px">
  <svg viewBox="0 0 640 220" role="img" aria-label="General A is a traitor. He tells B to attack and tells C to retreat. B passes on to C that A said attack. C now has two conflicting stories and cannot tell whether A lied or B lied.">
    <defs><marker id="byz-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M270 52L150 168" marker-end="url(#byz-head)" />
    <path class="edge" d="M370 52L490 168" marker-end="url(#byz-head)" />
    <path class="edge" d="M222 190H418" marker-end="url(#byz-head)" />
    <text class="edge-label" x="168" y="104">"attack"</text>
    <text class="edge-label" x="478" y="104">"retreat"</text>
    <text class="edge-label" x="320" y="180">"A said attack"</text>
    <g class="node node--call"><rect x="220" y="10" width="200" height="40" rx="8" /><text x="320" y="30">A (traitor)</text></g>
    <g class="node node--proc"><rect x="20" y="170" width="200" height="40" rx="8" /><text x="120" y="190">B (loyal)</text></g>
    <g class="node node--proc"><rect x="420" y="170" width="200" height="40" rx="8" /><text x="520" y="190">C (loyal)</text></g>
  </svg>
  <figcaption>C hears "retreat" from A and "A said attack" from B: either A or B is lying, and C can't tell which</figcaption>
</figure>

They proved that agreement is possible only if **n ≥ 3t + 1**: to survive t traitors you need more than three times as many generals. Two lessons follow:

- **Signatures change the game.** If every order is signed, a traitor who sends two different orders has signed proof of his own lie, and agreement becomes possible with many more traitors. End-to-end authentication beats trusting the path.
- **Wrong answers are worse than no answers.** A part that fails silently is easy to route around; one that keeps answering wrongly can poison everything. Design parts to **fail-stop**, or to be spotted and blocklisted quickly.

Byzantine fault tolerance (Castro and Liskov's PBFT, 1999, is the classic design) found a big new home in blockchains. Proof-of-stake chains such as Ethereum, and BFT engines such as CometBFT (formerly Tendermint), finalize a block once validators holding two-thirds of the stake sign it, the same 3t + 1 arithmetic. Bitcoin's proof-of-work instead assumes an honest majority of computing power; smaller chains with little hash power, such as Ethereum Classic in 2019 and 2020, have suffered real **51% attacks** that rewrote recent history.

## Redundancy in practice

Two classic ways to limit failures, often combined:

| Technique | How | Example |
|---|---|---|
| **redundancy** | spare copies take over | RAID, two power supplies, replicas in several data centres |
| **fail-stop** | carry checking information with the data and halt on any inconsistency | a bank batch job stops if the books don't balance; paired CPUs whose outputs are compared, disconnecting on mismatch |

Space Shuttle research in the 1970s led to fault-tolerant processors in aircraft and spacecraft, and to Tandem and Stratus machines for payments, where you could pull a failed board and plug in a new one while transactions kept flowing. Big providers later found it cheaper to use many commodity machines with clever software: if a machine dies, another takes over; then a rack; then a whole data centre or region.

Redundancy is not free:

| Cost | Example |
|---|---|
| **complexity** | banks left Stratus because unfamiliar tooling caused more software failures than the hardware redundancy saved |
| **confidentiality** | every extra site or backup is another place to steal from, and the links between data centres can be tapped (the Opponents section covers such tapping) |
| **deletion** | data you must destroy lives on many copies and backup tapes |
| **misconfiguration** | in the cloud, the common failure is developers who don't understand the provider's access controls and leave storage world-readable |

Redundancy can also mislead. In one case the book describes, a misaligned card reader garbled bits so that a simple XOR checksum still passed but the cryptographic check failed; a genuine card was flagged as forged and its owner was arrested. In aviation, trainee pilots are more likely to die from an engine failure in a twin than in a single-engine plane, and the two Boeing 737 MAX crashes came from software that read only one of two angle-of-attack sensors, with pilots not trained for the failure. **Redundancy is no cure for poor design**, and people must be trained to manage it.

## What is resilience for?

Ask what each resilience mechanism is for, and who has which incentives. The answer depends on whether it stays inside one system or crosses boundaries:

| Kind | Example | Design concern |
|---|---|---|
| **local**: replication inside a service | RAID, hot-spare racks, automatic failover in the cloud | at hundreds of thousands of servers, recovery must be automatic |
| **cross-boundary**: many parties, none fully reliable | opening a bank account by checking voter rolls, credit agencies and licence databases that disagree | trust decisions become complex reasoning about which inputs are wrong or jammed |
| **renewability**: recover security after a break | banks reissue cards (stripe to chip, weak chip to strong); pay-TV and SIM cards likewise; today, over-the-air software updates | plan the upgrade path before you need it |

The **direction of mistrust** shapes protocols. A server facing many possibly cheating clients and a client relying on several possibly faulty or malicious servers both want to control the flow of messages, so that a misbehaving party can't tie them up. Systems where everyone is unreliable and everyone suspects everyone else are the hardest to build.

> **Key idea:** decide first how parts fail. Parts that stop need 2f + 1 copies; parts that lie need 3f + 1, or signatures. Redundancy buys availability but costs complexity and confidentiality, and only helps if people understand and practise it.
