---
title: "Guarding keys"
order: 1
level: tamper-resistance
summary: "Where tamper-resistant chips and boxes are used, who attacks them and why, and how protecting keys went from weighted codebooks to smartcards."
topics: ["tamper resistance", "tamper evidence", "key material", "history"]
takeaways:
  - "A tamper-resistant device keeps a secret or enforces a rule in hostile hands: bank chips, SIMs, TPMs and HSMs."
  - "Tamper resistance is one option; also consider replicating and voting, threshold key splitting, or an enclave."
  - "The old goal still holds: reduce the street value of key material to zero by making extraction impossible or noticed."
  - "Quality varies hugely: MIFARE and key fobs fell to reverse engineering, while the best modules fall only to bad software."
---

## Chips that don't trust their owner

A tamper-resistant device keeps a secret, or enforces a rule, even while it sits in the hands of someone who would like to break it. You already carry several:

| Device | What it protects | Who wants to break it |
|---|---|---|
| bank card chip, SIM | the key that proves it's your account | card cloners, fraudsters |
| transit ticket, pay-TV card | paid service | fare dodgers, pirates |
| printer cartridge, console accessory chip | the vendor's aftermarket (**accessory control**) | rival makers, often lawfully |
| TPM in a laptop, phone or server | the root of trust for secure boot and disk encryption | thieves of the device, forensic labs |
| HSM in a bank, encrypting PIN pad in an ATM or shop terminal | PINs and the keys that protect them | insiders, organised crime |
| phone secure element or enclave | payment credentials, fingerprint templates, keys | phone thieves, malware |
| crypto module in a vending machine or meter | value counters, credit tokens | anyone who wants free credit |
| manufacturing control chip | the count of products made | an overseas factory running a "third shift" for the grey market |

*Update:* since 2020 the list has grown. FIDO security keys and phones hold **passkeys** in secure hardware (see [Managers and passkeys]({{ site.baseurl }}{% link _sec/03-11-managers-and-passkeys.md %})), most new phones carry an **eSIM** soldered to the board instead of a removable SIM, and cryptocurrency **hardware wallets** became a mass product.

Quality varies enormously. Reverse engineering car key fobs led to class breaks and more car theft (see [Protocols & replay]({{ site.baseurl }}{% link _sec/04-01-replay.md %})), reverse engineering MIFARE Classic opened building locks and transport tickets (see [Cards & smart locks]({{ site.baseurl }}{% link _sec/13-04-cards-and-smart-locks.md %})), and some card terminals could be subverted trivially. At the other end, the best bank and government modules resist every known physical attack; they fall only when they run bad software or talk to the user through an insecure device.

## Who does the attacking

The technology grew out of an arms race, and the attackers are a mixed crowd:

- **pay-TV pirates** cloning subscriber cards, against the TV industry;
- **aftermarket firms** breaking printer cartridge chips to sell compatible ink, against printer makers. Both sides act lawfully, so this race pushed attack and defence hard;
- **reverse engineering labs** working for lawyers to prove patent infringement;
- **academics** breaking things for glory and to advance the field;
- **grey areas**: unlocking a phone so it works on any network may or may not be a crime, depending on how you do it and where you live.

So a security engineer needs to know what tamper resistance can and can't do, and how good a given product really is.

## Other ways to the same goal

Tamper resistance is one option among several:

| Need | Option |
|---|---|
| stop people changing the software | physical barriers, sensors and alarms (a data centre; an ATM is basically a PC in a safe) |
| integrity and availability | replicate the work on several servers that vote on the result, as blockchains and other consensus protocols do |
| keep a key confidential | split it with a threshold scheme (see [Codes & quorums]({{ site.baseurl }}{% link _sec/15-03-codes-and-quorums.md %})) |
| keep data confidential while it is processed | a tamper-resistant device, or a CPU **enclave** such as SGX or TrustZone (see [Rings & enclaves]({{ site.baseurl }}{% link _sec/06-07-rings-and-enclaves.md %})) |

## From codebooks to chips

Protecting keys physically is centuries old:

- naval codebooks were weighted, and British ministers' dispatch boxes lined with lead, so they would sink if thrown overboard;
- codes were printed in water-soluble ink, Russian one-time pads on cellulose nitrate so they would burn fast, and one US wartime cipher machine came with thermite to destroy itself;
- surprise attacks still captured keys, so designers automated the response: some cipher machines erased their key settings when the case was opened, and early electronic devices did the same.

The Walker spy ring sold US Navy key material to the Soviets from the late 1960s until 1985. After that, engineers paid more attention to keys **in transit**, with one goal: **reduce the street value of key material to zero**.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 160" role="img" aria-label="The goal is to make a stolen key worthless. One way is a tamper-resistant device, from which the key can't be extracted. The other is a tamper-evident package, from which extraction would be noticed, so the key can be replaced before it is used.">
    <defs><marker id="keys-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 70L288 38" marker-end="url(#keys-head)" />
    <path class="edge" d="M211 90L288 122" marker-end="url(#keys-head)" />
    <path class="edge" d="M500 30H528" marker-end="url(#keys-head)" />
    <path class="edge" d="M500 130H528" marker-end="url(#keys-head)" />
    <g class="node node--call"><rect x="1" y="55" width="210" height="50" rx="8" /><text x="106" y="80">key worth zero</text></g>
    <g class="node node--proc"><rect x="290" y="5" width="210" height="50" rx="8" /><text x="395" y="30">tamper resistant</text></g>
    <g class="node node--proc"><rect x="290" y="105" width="210" height="50" rx="8" /><text x="395" y="130">tamper evident</text></g>
    <g class="node node--ok"><rect x="530" y="5" width="169" height="50" rx="8" /><text x="614" y="30">can't extract</text></g>
    <g class="node node--ok"><rect x="530" y="105" width="169" height="50" rx="8" /><text x="614" y="130">theft noticed</text></g>
  </svg>
  <figcaption>Either the key can't be taken, or taking it shows, so it is revoked before it does harm</figcaption>
</figure>

Tamper evidence is the subject of [Seals and forgers]({{ site.baseurl }}{% link _sec/16-01-seals-and-forgers.md %}). The carriers of keys changed over time:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 70" role="img" aria-label="Key carriers over time: paper keys in tattle-tale containers that show tampering, then fill guns that dispense electronic keys in a controlled way, then smartcards and key-shaped chips, then key distribution by authentication protocols once the first keys are loaded.">
    <defs><marker id="keys2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 35H195" marker-end="url(#keys2-head)" />
    <path class="edge" d="M367 35H391" marker-end="url(#keys2-head)" />
    <path class="edge" d="M563 35H587" marker-end="url(#keys2-head)" />
    <g class="node node--muted"><rect x="1" y="15" width="170" height="40" rx="8" /><text x="86" y="35">tattle-tale box</text></g>
    <g class="node node--muted"><rect x="197" y="15" width="170" height="40" rx="8" /><text x="282" y="35">fill gun</text></g>
    <g class="node node--proc"><rect x="393" y="15" width="170" height="40" rx="8" /><text x="478" y="35">smartcard</text></g>
    <g class="node node--ok"><rect x="589" y="15" width="170" height="40" rx="8" /><text x="674" y="35">protocols</text></g>
  </svg>
  <figcaption>Paper keys in containers that show tampering, then electronic fill guns, then chips; once the first keys are in, protocols deliver the rest</figcaption>
</figure>

Your SIM and bank card are the most visible descendants of the fill gun. Key control also became a policy tool: the US and UK governments supplied live keys only to devices that had been accredited, which kept unapproved equipment off their networks.

> **Key idea:** tamper resistance lets a device keep secrets and enforce rules in hostile hands. Its oldest goal still holds: make a stolen key worthless, either because it can't be extracted or because extraction is noticed.
