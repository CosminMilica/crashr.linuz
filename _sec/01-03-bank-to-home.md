---
title: "Bank to home"
order: 3
level: introduction
summary: "Four settings, a bank, a military base, a hospital and a home: what each protects, from whom, and how."
topics: ["banking", "military", "healthcare", "smart home"]
takeaways:
  - "Bank, base, hospital and home protect different assets from different opponents, so there is no single recipe for secure."
  - "Banks defend against their own staff with double-entry bookkeeping, two-person approval and mandatory holidays."
  - "Each online-banking defence pushes crooks to the next weak spot: phishing, then SIM swap, then scams that trick you into paying."
  - "Keyless car entry is challenge and response, so a relay can carry the exchange from your hall to the car."
  - "Hospitals need safety and privacy, and they had standby generators but no standby network."
---

## Four settings at a glance

Each setting protects different things from different people. That is why there is no single recipe for "secure".

| Setting | What is protected | From whom | Typical mechanisms |
|---|---|---|---|
| Bank | money, account records, customer logins | dishonest staff, fraudsters, phishing gangs, state hackers | double-entry bookkeeping, two-person approval, crypto in cards and ATMs, multi-factor login, monitored alarms |
| Military base | secrets, communications, weapons | foreign states | encryption, hard-to-detect radio, classification and compartments, biometrics |
| Hospital | patient safety, privacy, availability of care | errors, nosy insiders, ransomware gangs | access by care relationship, anonymisation, safe device design, fallback procedures |
| Home | money, privacy, physical safety, the car | burglars, car thieves, phone fraudsters, the vendors' clouds | alarms, car immobilisers, phone and SIM authentication, software updates |

## The bank

A bank runs many security-critical systems, each with its own threat:

| System | Main threat | Defence |
|---|---|---|
| core bookkeeping | its **own staff** (the book notes about 1% of branch staff are fired each year, mostly for petty theft) | double-entry: every debit matches a credit, so money moves but is never created; two people sign large transfers; alarms on odd patterns; mandatory holidays, so hidden fraud surfaces while you are away |
| ATMs and card terminals | outsiders and insiders exploiting loopholes ("phantom withdrawals") | cryptography: ATMs were its first big civilian use. The same ideas now run card payments, contactless and phone wallets |
| website and app | **phishing** and account takeover | an arms race, below |
| interbank messaging | high-tech crime, state hackers | bookkeeping controls, access control, cryptography |
| branches | robbery, break-ins | the stone front is theatre; the real control is a monitored alarm whose link is protected by crypto so a robber can't fake "all's well" |

Online banking shows how each defence moves the crooks to the next weak spot:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 100" role="img" aria-label="Passwords were beaten by phishing, SMS codes by SIM swaps, and app approvals or passkeys push crooks to scamming the customer into sending the money themselves.">
    <defs><marker id="bank-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 65H179" marker-end="url(#bank-head)" />
    <path class="edge" d="M301 65H360" marker-end="url(#bank-head)" />
    <path class="edge" d="M512 65H588" marker-end="url(#bank-head)" />
    <text class="edge-label" x="151" y="26">phishing</text>
    <text class="edge-label" x="331" y="26">SIM swap</text>
    <text class="edge-label" x="551" y="26">social engineering</text>
    <g class="node node--muted"><rect x="1" y="45" width="120" height="40" rx="8" /><text x="61" y="65">passwords</text></g>
    <g class="node node--muted"><rect x="181" y="45" width="120" height="40" rx="8" /><text x="241" y="65">SMS codes</text></g>
    <g class="node node--ok"><rect x="362" y="45" width="150" height="40" rx="8" /><text x="437" y="65">app, passkey</text></g>
    <g class="node node--call"><rect x="590" y="45" width="169" height="40" rx="8" /><text x="674" y="65">you pay crooks</text></g>
  </svg>
  <figcaption>Each label is the attack that pushed banks to the next step</figcaption>
</figure>

- **Phishing** (from about 2005): fake sites collect passwords. Mechanisms designed in the 1990s failed once crooks attacked the *customers* instead of the bank.
- **SMS codes**: crooks talk a phone shop into moving your number to their SIM (**SIM swap**). NIST guidance treats SMS codes as a weaker, "restricted" option.
- **App approval and passkeys** *(update)*: since the book, EU rules (PSD2 strong customer authentication) made two-factor login standard, and banks moved to in-app approval and, increasingly, passkeys, which phishing sites can't replay.
- **Authorised push payment (APP) scams** *(update)*: so crooks now trick you into sending the money yourself, posing as the bank, the police or a seller. In the UK, banks must reimburse most victims since October 2024.

Interbank systems are the high-tech criminal's dream. North Korea's state hackers took about 81 million dollars from Bangladesh Bank via SWIFT in 2016 *(update: since then they mostly rob cryptocurrency platforms, about 1.5 billion dollars from the Bybit exchange in 2025)*.

## The military base

Military money funded much of the early research into computer security:

- **Communications.** Encryption alone isn't enough: an enemy who sees encrypted traffic can still find and attack the transmitter. **Low-probability-of-intercept** radio (frequency hopping, spread spectrum) hides it; Bluetooth uses the same tricks.
- **Electronic warfare.** Jamming, spoofing and counter-countermeasures were real long before denial-of-service attacks on websites. *(Update: GPS jamming and spoofing near war zones now regularly disrupt civilian airliners, and drone warfare in Ukraine is a daily electronic arms race.)*
- **Secrets.** Data is labeled (Secret, Top Secret) and split into **compartments** known to a few people. **Information flow** rules let you copy a file up from Secret to Top Secret, never down. The effort to automate this produced the access control in your phone and laptop (see the Access control section).
- **Nuclear weapons** gave us strong authentication, fibre-optic alarm sensors and biometrics, such as the fingerprint and iris scans behind India's national ID system, Aadhaar.

The lesson that spread: software has to be **maintained for decades**. Cars and fridges now hold software too. The EU's 2019 consumer rules require updates for as long as the buyer can reasonably expect; *(update)* the Cyber Resilience Act adds security updates for a stated support period, normally at least five years. The book's reading: a car sold for seven years may need about twenty years of patches.

## The hospital

Healthcare is mostly about **safety** and **privacy**:

- **Safety usability.** Badly designed medical devices kill people; infusion pumps are the worst case, with several models per hospital and different controls on each. A device found hackable is far more likely to be recalled, so security pressure improves safety. *(Update: since 2023 the US FDA requires a cybersecurity plan before it clears a connected device.)*
- **Who sees which record.** Not every staff member should see every patient. The European Court of Human Rights ruled that patients can limit access to the clinicians who treat them, which needs rules like "nurses see patients treated in their ward in the last 90 days". Harder than it looks. (US law, HIPAA, sets a lower bar; in Europe, GDPR treats health data as a special category.)
- **Anonymisation is hard.** Removing names isn't enough: "men born in 1953, treated for an irregular heartbeat on 19 October 2003" points to one former UK prime minister. Every extra dataset, genetic data of relatives included, makes re-identification easier.
- **New technology, new failure modes.** When WannaCry hit British hospitals in 2017, they cut their networks and had to close emergency departments: X-rays no longer travel in envelopes but via a distant server. There were standby generators but **no standby network**.

> **Note (update):** ransomware gangs now target healthcare on purpose. In 2024 the Change Healthcare attack stalled US claims processing for weeks and exposed data on about 190 million people, and the Synnovis attack made London hospitals postpone thousands of operations and appointments. Cloud and shared services also fail together: a faulty CrowdStrike update in July 2024 crashed about 8.5 million Windows machines, hospitals included.

The book also flags **accessory control**: some devices authenticate their spare parts, like printers check ink. It raises prices and adds fragility when supply chains break. Healthcare is a bigger share of the economy than banking or defence, and the largest source of privacy breaches wherever reporting them is mandatory.

## The home

Your household already runs secure systems, starting with the ones above: online banking, an online doctor's portal, an insulin pump talking to a bedside dock, a burglar alarm sending encrypted "all's well" signals every few minutes.

**The car key.** Older keys send an encrypted unlock command when you press a button. Keyless entry instead has the car send a **challenge** that the key in your pocket answers. Drop the button press, and a thief can **relay** that exchange from your hall to the car:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 110" role="img" aria-label="The car sends its challenge to a relay near the car, which forwards it over a long link to a relay near the house door, which reaches the key in the hall. The key's response travels back the same way.">
    <defs><marker id="car-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 58H177" marker-end="url(#car-head)" />
    <path class="edge" d="M331 58H397" marker-end="url(#car-head)" />
    <path class="edge" d="M561 58H627" marker-end="url(#car-head)" />
    <path class="edge" d="M629 82H113" marker-end="url(#car-head)" />
    <text class="edge-label" x="145" y="30">radio</text>
    <text class="edge-label" x="365" y="30">long link</text>
    <text class="edge-label" x="595" y="30">radio</text>
    <g class="node node--proc"><rect x="1" y="45" width="110" height="50" rx="8" /><text x="56" y="70">car</text></g>
    <g class="node node--call"><rect x="179" y="45" width="152" height="50" rx="8" /><text x="255" y="70">relay at car</text></g>
    <g class="node node--call"><rect x="399" y="45" width="162" height="50" rx="8" /><text x="480" y="70">relay at door</text></g>
    <g class="node node--muted"><rect x="629" y="45" width="130" height="50" rx="8" /><text x="694" y="70">key in hall</text></g>
  </svg>
  <figcaption>The challenge goes right, the key's answer comes back left: the car thinks the key is beside it</figcaption>
</figure>

Car thefts rose sharply after keyless entry spread. *(Update: newer digital keys use ultra-wideband radio to measure the real distance to the key, which defeats simple relays; thieves have also moved on to injecting commands into the car's internal CAN network through a headlight connector.)*

The rest of the home:

- **The phone** authenticates to the network with a challenge-response protocol, but a fake base station (**IMSI catcher**, "Stingray") can track or intercept it, and a **SIM swap** steals your number. *(Update: 5G hides the permanent subscriber ID, but attackers force phones down to 2G, so Android, and the iPhone's Lockdown Mode, let you switch 2G off. With passkeys synced through your phone's cloud account, that account becomes the key to everything.)*
- **Prepayment meters** in over 100 countries are topped up with 20-digit codes; pay-as-you-go solar panels in Kenya unlock with codes bought by phone. *(Update: the token format's built-in date counter ran out in November 2024, so millions of meters had to be re-keyed before it did.)*
- **Privacy at home.** Burglars fear occupants more than locks, so monitoring helps; but smart speakers, doorbell cameras and other gadgets now listen and watch, with processing done in vendors' clouds. Your home's security depends on remote systems you don't control. *(Update: in 2025 Amazon removed the option, on the Echo models that had it, to process voice commands only on the device. The Matter standard lets some smart-home devices work locally, without a cloud.)*

Many such devices will be badly designed. In 2019 the EU recalled a children's smartwatch whose unencrypted cloud link let anyone download a child's location history and make the watch call any number.

> **Note (update):** regulation has caught up with the home. The UK banned default universal passwords in connected products in April 2024, the EU added cybersecurity rules for radio devices in August 2025, and the Cyber Resilience Act will cover almost all connected products from 2027. Trackers and smart-home gear are also used for stalking; Apple and Google phones now warn you about an unknown tracker moving with you.

Civil engineers learn more from the one bridge that falls than from the hundred that stand. Security engineering is the same: know how systems have failed.

> **Key idea:** a bank, a base, a hospital and a home protect different assets from different opponents with different mechanisms. Always start by asking what is protected, and from whom.
