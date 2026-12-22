---
title: "PBXes & VoIP"
order: 3
level: phones
summary: "Insecure end systems from hacked voicemail to dial-through fraud on company PBXes, feature interactions that defeat caller checks, and VoIP: SIP scanning, caller-ID spoofing, STIR/SHAKEN and the end of the analogue phone line."
topics: ["dial-through fraud", "feature interaction", "caller-ID spoofing", "STIR/SHAKEN"]
takeaways:
  - "Change your voicemail PIN: unclaimed login codes sent by voice call land there, and default PINs are widely known."
  - "DISA dial-through fraud works because PBX PINs stay at default and neither telecoms nor security staff own the dial tone."
  - "Forwarding, conferencing and connect-you services break the link between a number and a person, so callbacks prove nothing."
  - "VoIP caller ID is simply asserted by the caller's network, and a PBX can see over a million registration guesses a day."
  - "STIR/SHAKEN attests who originated a call (A, B or C), but it breaks at old circuit hops and does not mean the call is wanted."
---

## Voicemail

Once signalling was closed off, attackers turned to the equipment at the edges: terminal equipment and the features layered on top. **Voicemail** was an early target, whether a box at home or a service in the network. Many people never change the default PIN, and some services let you in without one if the call seems to come from the owner's number.

The most notorious case: in 2011 it emerged that an investigator for the UK's *News of the World* had hacked the voicemail of Milly Dowler, a murdered schoolgirl, years earlier, interfering with the police search. The outrage closed the paper, led to criminal convictions, including that of a former editor who had become the Prime Minister's press chief, and to a public inquiry into the press.

*Update:* voicemail still matters because other systems lean on it. Messaging apps can send a login code by voice call; if you don't pick up, the code lands in your voicemail, and an attacker who knows the default PIN can read it and take over the account. Pick a voicemail PIN and turn on the app's own registration lock (see [Signal]({{ site.baseurl }}{% link _sec/20-02-signal.md %})).

## Dial-through fraud

The big money is in companies and government bodies, which can run up big bills. A company's **PBX** (private branch exchange) often offers **DISA** (direct inward system access): staff call a toll-free number, enter a PIN, and call out again at the company's cheap rates. Crooks learn and trade the PINs:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 216" role="img" aria-label="Dial-through fraud. A crook calls a company's PBX on its toll-free number and enters a PIN, then calls out through the PBX to a premium-rate or international number. The premium line operator shares the revenue with the crook, while the company is billed for the calls.">
    <defs><marker id="pbx-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M162 82H298" marker-end="url(#pbx-head)" />
    <path class="edge" d="M462 82H598" marker-end="url(#pbx-head)" />
    <path class="edge" d="M680 60V24H80V56" marker-end="url(#pbx-head)" />
    <path class="edge" d="M380 104V158" stroke-dasharray="6 5" marker-end="url(#pbx-head)" />
    <text class="edge-label" x="230" y="70">toll-free + PIN</text>
    <text class="edge-label" x="530" y="70">calls out</text>
    <text class="edge-label" x="380" y="16">share of the revenue</text>
    <text class="edge-label" x="420" y="136">billed</text>
    <g class="node node--call"><rect x="1" y="60" width="160" height="44" rx="8" /><text x="81" y="82">crook</text></g>
    <g class="node node--proc"><rect x="300" y="60" width="160" height="44" rx="8" /><text x="380" y="82">company PBX</text></g>
    <g class="node node--call"><rect x="600" y="60" width="159" height="44" rx="8" /><text x="679" y="82">premium line</text></g>
    <g class="node node--muted"><rect x="300" y="160" width="160" height="44" rx="8" /><text x="380" y="182">company pays</text></g>
  </svg>
  <figcaption>The crook is paid by the premium line; the company that left its dial tone open pays the bill</figcaption>
</figure>

Why it keeps working:

- **Default and backdoor credentials.** DISA PINs are often left at the factory default; many PBXes have fixed engineering passwords for remote maintenance, and the book notes the common belief that exported PBXes carry access for law enforcement. Such features get found and abused.
- **Nobody owns the problem.** The telecoms team that runs the PBX rarely thinks about security, and the security team rarely thinks about phones. Companies don't realise they must guard their **dial tone**.
- **Nobody wants to investigate.** Police are reluctant, and phone companies dislike disputed bills, even when they sold the insecure PBX.
- **Evading surveillance.** Criminals value a hijacked PBX for calls that won't be tapped. Scotland Yard's own PBX was used to make about £1m of calls. A gang smuggling workers from China into Britain ran over £1m of calls through an English council's PBX, routed via a hacked PBX in Albania so that the international leg ran between numbers no agency was watching.

Mostly, though, dial-through fraud is driven by premium-rate operators in league with the crooks. The book cites industry estimates of PBX fraud losses falling from about $5bn in 2011 to about $3.9bn in 2017, about half of it through VoIP by then.

Home users were hit too: in 2006 the **Red Browser** worm cashed out by sending premium SMS from infected phones, the start of mobile premium-rate malware (Android malware comes later in this section).

## Feature interaction

Each phone feature makes sense alone; combined, they defeat checks that rely on knowing who is at the other end:

| Feature | Intended use | Abuse |
|---|---|---|
| **automated collect calls**, with a Spanish option | prisoners may only call collect; the machine records their name | inmates gave their "name" as "If you want to hear this message in English, press 33", so the callee's PBX accepted the call and the operator gave them an outside line |
| **directory enquiries that connect you** | for drivers who can't dial | bypasses call barring (children calling sex lines) and hides the real number from the phone bill |
| **call forwarding** | reach someone away from their desk | a fraudster tells the victim to "confirm their number" by dialling a code that actually forwards their calls, so the bank's callback reaches the crook |
| **conference calling** | meetings | someone under a curfew is "at home" on caller ID because their partner bridges the probation service's call to their mobile |

> **Note:** a callback or a caller-ID check proves only that the call went through the network to *some* phone. Forwarding, conferencing and connection services break the link between a number and a place or person.

## VoIP

In **voice over IP**, speech is digitised, compressed and sent as packets. Almost all calls now travel over IP inside the phone companies' networks, and many office and home phones are VoIP devices.

- **SIP**, the main VoIP protocol, has had its bugs, but most attacks hit poor configuration. Scanners never stop: a PBX can get over a million registration attempts a day, guessing extension passwords to call expensive international numbers. This is dial-through fraud again.
- **Caller ID is easy to fake.** The caller's network simply asserts a number, and VoIP made it trivial for robocallers and scammers to show any number they like, including your bank's.
- **Emergency calls.** Governments want 911 or 999 calls to work and to give the caller's location, but a packet stream can come from anywhere and nobody controls the whole Internet's quality of service.
- **Power.** A VoIP phone dies in a power cut, so the mobile network has quietly become the default emergency system.

### Signing the caller's number

The US answer to spoofed robocalls is **STIR/SHAKEN**, which the FCC required large carriers to deploy on their IP networks by June 2021. The originating carrier signs the call's number and an **attestation level** (A: we know this customer and they own this number; B: we know the customer but not the number; C: we only passed the call on), and the receiving carrier checks the signature.

| It helps | It doesn't |
|---|---|
| makes "neighbour spoofing" and fake bank numbers detectable on fully IP paths | the chain breaks at any old circuit-switched hop, and calls from abroad arrive unsigned |
| identifies which carrier let a call in, so regulators can trace it back | a signature says who originated the call, not that it is wanted: crooks use small carriers that sign anything |
| feeds call labels and blocking ("spam likely") | billions of robocalls a month still reach US phones |

Enforcement fills the gaps: carriers must file robocall plans in the FCC's **Robocall Mitigation Database**, and those left out can be cut off by other carriers. Other countries took their own routes: Canada adopted STIR/SHAKEN in 2021 and France its own number authentication in 2024, while the UK, Germany and Finland, among others, have networks block or hide calls from abroad that show a domestic number. Police also go after the tools: in 2022 an international operation took down **iSpoof**, a website that sold number spoofing to fraudsters, and its UK administrator was jailed in 2023.

### The end of the analogue line

Many countries are retiring the copper telephone network. The UK plans to switch off its analogue lines by January 2027, after a pause over failures of telecare alarms that dialled over the old lines. Devices that assumed a powered, always-on line (alarms, lift phones, telecare pendants) must move to IP or cellular; see [Cut the line]({{ site.baseurl }}{% link _sec/13-06-cut-the-line.md %}).

> **Key idea:** end systems and features are where phone networks got broken after signalling closed: default PINs on voicemail and PBXes, and features whose combination breaks the tie between a number and a person. Never treat a caller ID, a callback or "dial this code" as proof of identity.
