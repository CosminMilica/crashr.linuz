---
title: "Rogue telcos"
order: 4
level: phones
summary: "When the phone company is the attacker: cramming, slamming, disguised premium rates, wangiri and revenue share fraud, sold location data and breached call records, and the economics that leave telcos without a duty of care."
topics: ["cramming", "slamming", "revenue share fraud", "confusion pricing"]
takeaways:
  - "Operators bill each other on trust: a call record from another carrier is added to your bill and paid."
  - "Cramming, slamming, consent by tricky call flow and wangiri (one ring, then you call back at premium rates) exploit that trust."
  - "With high fixed costs and near-zero marginal cost, markets drift to dominant firms and confusion pricing."
  - "Nobody in the chain is paid to protect the subscriber, so duty of care arrives only when a regulator imposes it."
  - "IRSF and SMS pumping send traffic to premium numbers; defend with rate limits, destination blocking, or no SMS at all."
---

## Billing that trusts everyone

Phone fraud isn't only crooked customers cheating phone companies. Phone companies cheat too, and the billing system lets them. It was designed when phone companies were state monopolies that trusted each other: if company A sends a **call data record** (CDR) saying your phone called its subscriber, your company B adds it to your bill and pays A. B has no reason to quibble, because it keeps a cut.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 104" role="img" aria-label="Cramming. A rogue telco sends a call record to your phone company, which bills you. You pay your phone company, which pays the rogue telco minus a cut. Nobody along the chain checks that the call happened.">
    <defs><marker id="cram-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 42H298" marker-end="url(#cram-head)" />
    <path class="edge" d="M462 42H598" marker-end="url(#cram-head)" />
    <path class="edge" d="M598 62H462" marker-end="url(#cram-head)" />
    <path class="edge" d="M298 62H162" marker-end="url(#cram-head)" />
    <text class="edge-label" x="230" y="22">call record</text>
    <text class="edge-label" x="530" y="22">your bill</text>
    <text class="edge-label" x="530" y="90">you pay</text>
    <text class="edge-label" x="230" y="90">pays, keeps a cut</text>
    <g class="node node--call"><rect x="1" y="30" width="160" height="44" rx="8" /><text x="81" y="52">rogue telco</text></g>
    <g class="node node--proc"><rect x="300" y="30" width="160" height="44" rx="8" /><text x="380" y="52">your telco</text></g>
    <g class="node node--muted"><rect x="600" y="30" width="159" height="44" rx="8" /><text x="679" y="52">you</text></g>
  </svg>
  <figcaption>Cramming works because every link in the billing chain trusts the one before and profits from passing the charge on</figcaption>
</figure>

The book's author was nearly a victim himself: months after he cancelled his wife's stolen phone in Spain, a Spanish operator billed roaming charges to the dead SIM, and the home operator insisted they be paid. Only a personal contact with the operator's CEO got them cancelled. Ordinary customers get the short end of the stick, and UK operators' answer to complaints was to sell "insurance" against fraudulent charges, which the book calls a clear regulatory failure.

| Scam | How it works | Lesson |
|---|---|---|
| **cramming** | bill many small, unauthorised charges, often to numbers seen before, knowing most people won't notice | billing among operators assumes honesty |
| **slamming** | switch a subscriber to your service without consent | not just fly-by-night firms: AT&T was fined for it and for forging customers' signatures, caught when it forged the signature of a Texas subscriber's dead spouse |
| **consent by trick** | a US toll-free line asks "can we call you back?"; saying yes, or pressing keys at voice prompts, counts as accepting premium charges | consent buried in a call flow isn't real consent |
| **premium rates in disguise** | once regulators made carriers offer premium-rate blocking, premium services moved to international numbers in small countries | an international agreement (the Nairobi Convention) stops carriers blocking whole destinations selectively |
| **wangiri** ("one ring and cut") | your phone rings once from an international number; call back and you pay a premium rate | warnings work only if people remember them |

## SMS as a wallet

By the time smartphones arrived, phone companies were used to taking a cut of payments made by text: parking in London, ferry tickets in Finland. Once phones carried malware, botnet herders could spend their victims' credit through premium SMS. Payment has moved into apps, and SMS abuse got so bad that Google and Apple no longer let ordinary apps send or receive texts. The book then asks the obvious question: why have telcos never felt a duty of care towards their customers?

## The economics of telecoms

The answer starts with costs. A national network costs billions to build, but an extra call or download costs almost nothing. As [Incentives & monopoly]({{ site.baseurl }}{% link _sec/08-01-incentives.md %}) explains, such markets drift towards dominant firms:

- **Monopoly, then regulated competition.** Telephony was long a "natural monopoly", state-run almost everywhere and heavily regulated in the US. After AT&T was broken up and BT privatised in the 1980s, countries moved to regulated competition: a fixed number of mobile licences, open competition in long distance, a regulated monopoly on the local line.
- **Prices fall to cost.** Where competition is real, prices collapsed. Skype and WhatsApp made international calls essentially free.
- **Confusion pricing.** Elsewhere, products churn constantly: generous introductory deals, then quiet rises; broadband, mobile and TV bundled together. If you check prices all the time you get good deals; if you don't, you get unpleasant surprises.

Put together, the customer can't judge security, the operator profits from charges it passes on, and regulators are weak. Nobody in the chain is paid to protect the subscriber.

## Since 2020

- **Selling location.** In 2024 the US FCC fined AT&T, Verizon and T-Mobile (including Sprint, which it had bought) about $200 million in total for selling customers' real-time location through data brokers without proper consent. The practice came to light in 2018, when it emerged that bounty hunters and a prison phone company could look up almost anyone's phone.
- **Carriers as data custodians.** In 2021 T-Mobile lost personal data, including US social security numbers, on about 76 million current, former and prospective customers. In 2024 AT&T disclosed that call and text records of nearly all its mobile customers for six months of 2022 (who called whom, not the content) had been stolen from its account on a cloud data platform. Metadata at that scale is a map of everyone's social network (see [Traces & graphs]({{ site.baseurl }}{% link _sec/11-04-traces-and-graphs.md %})). The same year, state hackers were found inside several US carriers (see [Signalling & switches]({{ site.baseurl }}{% link _sec/22-02-signalling-and-switches.md %})).
- **Revenue share fraud.** The premium-rate game now runs internationally. In **international revenue share fraud** (IRSF), crooks get numbers from resellers of expensive international ranges, then pump calls to them through hacked PBXs and SIP accounts, stolen SIMs or roaming phones, and collect their share before the operators settle accounts weeks later. Industry surveys put total telecom fraud at about $39 billion a year, with IRSF among the largest items. Wangiri hasn't stopped either: the 2020 US robocall study the book cites found none, but operators and regulators in Europe and elsewhere still warn about one-ring waves.
- **SMS pumping.** The same trick works on text messages: bots fill in sign-up forms so that a service sends one-time codes to premium number ranges, and the service pays per message. Twitter's owner said in 2023 it was losing about $60 million a year this way, one reason it limited SMS two-factor login to paying users. Defences: rate limits, blocking unexpected destination countries, and not sending SMS at all where an app or passkey will do.
- **Some duty of care, imposed.** Regulators have started to force it. US FCC rules adopted in 2023 require carriers to authenticate customers securely before moving a number to a new SIM or another carrier, to notify the customer, and to offer account locks (SIM swaps are covered later in this section and in [Account takeover]({{ site.baseurl }}{% link _sec/12-10-account-takeover.md %})). In the UK, Ofcom banned inflation-linked mid-contract price rises from January 2025: contracts must state any rise in pounds and pence.

> **Key idea:** telecom billing was built on mutual trust between operators, so operators can bill you for things you never did, and each link in the chain profits from passing the charge on. With high fixed costs, weak regulation and confused customers, nobody has a duty of care unless a regulator imposes one.
