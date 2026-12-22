---
title: "Account takeover"
order: 10
level: banking
summary: "Online banking under attack: phishing and money mules, CAP readers, man-in-the-browser malware, and phones as second factors from SMS to bank apps."
topics: ["money mules", "CAP", "man-in-the-browser", "SIM swap"]
takeaways:
  - "An allow-list of payees set up through a separate channel is still one of the strongest controls in online banking."
  - "Attackers beat every link in turn, so strengthen detection and recovery too: quick takedown, and chasing mules and cash-out."
  - "Man-in-the-browser malware means you must confirm payee and amount on a separate device, which PSD2 dynamic linking requires."
  - "SMS codes fall to SIM swap, SS7 and real-time phishing; app approvals and passkeys resist more."
  - "Two factors need independent channels: malware on a phone can control both a banking app and its approval app."
---

## Allow-listed payees

The first home banking service ran in 1985 on Prestel, British Telecom's videotex system. When Prestel was hacked the press panicked, but there was little risk: you could only pay your own accounts and **nominated payees** you had registered on a paper form in a branch. An allow-list of payees, set up through a separate channel, is still one of the strongest controls in online banking. Phone banking followed in the early 1990s and bank websites in the late 1990s, and then the phishermen arrived.

## Phishing and mules

Phishing against bank accounts took off from 2003 (see [Phishing & opsec]({{ site.baseurl }}{% link _sec/03-06-phishing.md %})): from typo domains such as `barqlays.com` to deceptive ones such as `barclays.othersite.com`. Banks first blamed customers. Criminal forums from about 2005 let gangs specialise: one wrote the malware, one ran the botnet, one laundered the money. Stolen money went to whichever bank was slowest to react.

Losses were very uneven: of £35m lost by UK banks to online fraud in 2006, over £33m fell on one bank. A competitor explained the difference: spot account takeovers quickly and chase them hard, so the mule finds his account frozen before he reaches the money transfer office. The gangs learned to avoid such banks.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 150" role="img" aria-label="The attack chain runs from lure to stolen login, account takeover, transfer to a mule account and cash-out. Under each step is a defence: site takedown, passkeys, the fraud engine, freezing mule accounts fast, and anti-money-laundering checks.">
    <defs><marker id="ato-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M128 30H155" marker-end="url(#ato-head)" />
    <path class="edge" d="M285 30H312" marker-end="url(#ato-head)" />
    <path class="edge" d="M442 30H469" marker-end="url(#ato-head)" />
    <path class="edge" d="M599 30H626" marker-end="url(#ato-head)" />
    <path class="edge" d="M64 52V98" stroke-dasharray="2 6" />
    <path class="edge" d="M221 52V98" stroke-dasharray="2 6" />
    <path class="edge" d="M378 52V98" stroke-dasharray="2 6" />
    <path class="edge" d="M535 52V98" stroke-dasharray="2 6" />
    <path class="edge" d="M692 52V98" stroke-dasharray="2 6" />
    <g class="node node--call"><rect x="1" y="10" width="126" height="40" rx="8" /><text x="64" y="30">lure</text></g>
    <g class="node node--call"><rect x="158" y="10" width="126" height="40" rx="8" /><text x="221" y="30">stolen login</text></g>
    <g class="node node--call"><rect x="315" y="10" width="126" height="40" rx="8" /><text x="378" y="30">takeover</text></g>
    <g class="node node--call"><rect x="472" y="10" width="126" height="40" rx="8" /><text x="535" y="30">mule account</text></g>
    <g class="node node--call"><rect x="629" y="10" width="126" height="40" rx="8" /><text x="692" y="30">cash-out</text></g>
    <g class="node node--ok"><rect x="1" y="100" width="126" height="40" rx="8" /><text x="64" y="120">takedown</text></g>
    <g class="node node--ok"><rect x="158" y="100" width="126" height="40" rx="8" /><text x="221" y="120">passkeys</text></g>
    <g class="node node--ok"><rect x="315" y="100" width="126" height="40" rx="8" /><text x="378" y="120">fraud engine</text></g>
    <g class="node node--ok"><rect x="472" y="100" width="126" height="40" rx="8" /><text x="535" y="120">freeze fast</text></g>
    <g class="node node--ok"><rect x="629" y="100" width="126" height="40" rx="8" /><text x="692" y="120">AML checks</text></g>
  </svg>
  <figcaption>Account takeover is a chain (top); you can break it at any link (bottom), not only at login</figcaption>
</figure>

Both sides fought at every link:

- **Takedown**: specialist firms got fast at removing phishing sites, so crooks used **fast flux**, hosting each site on a botnet and sending each victim to a different IP address.
- **Cash-out**: money left through e-gold until the FBI shut it in 2007, then through banks in the Baltics to Russia, then through **money mules** recruited with fake work-from-home jobs to receive payments and forward them by Western Union. Today it goes through crypto and gift cards too.
- **Mule banks**, where laundering was easy, suffered less fraud: gangs spared their customers to keep the channel open.

This is the prevent-detect-recover model from earlier in this section. Where authentication alone cannot stop the attack, you strengthen detection and recovery along the rest of the chain.

## CAP readers

In 2006 the banks announced a two-factor scheme built on EMV: the **Chip Authentication Program** (CAP; Visa calls it Dynamic Passcode Authentication). You put your bank card into a pocket reader and type your PIN, which the card checks. Then:

| Mode | You type | The reader shows |
|---|---|---|
| identify | nothing | a one-time password to log on |
| respond | a challenge from the bank | the response |
| sign | digits of the payee's account number and the amount | a code bound to that payment |

The card computes a MAC over the data and its own transaction counter, under a key shared with the bank, and the reader shows a truncated MAC plus a few bits of the counter. Two weaknesses:

- a card put into a rogue terminal can be made to produce CAP codes, though logging on usually needs a password as well;
- the reader tells a mugger whether the PIN you gave him is right, so he can check it on the spot instead of marching you to an ATM. This has led to killings, and the book calls it negligent design: 1980s password calculators simply gave a wrong answer for a wrong PIN.

## Banking malware

When phishing got harder, crooks first worked harder at persuasion: German customers, who had printed lists of one-time codes, were talked into typing in the whole list. Others automated. From 2007, malware families such as Zeus, Torpig, SpyEye, Emotet, TrickBot and Dridex took hundreds of millions in total, spreading through Word macros and drive-by downloads. By about 2011 they ran **man-in-the-browser** attacks:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 290" role="img" aria-label="You ask the infected browser to pay 100 pounds to Alice. The malware sends the bank an order to pay 9,000 pounds to a mule. The bank confirms, and the malware shows you a page saying 100 pounds was paid to Alice. The defence is a separate device that shows what the bank actually received.">
    <defs><marker id="mitb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M110 46V232" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M380 46V232" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M650 46V232" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M114 80H376" marker-end="url(#mitb-head)" />
    <path class="edge" d="M384 124H646" stroke-dasharray="7 5" marker-end="url(#mitb-head)" />
    <path class="edge" d="M646 168H384" marker-end="url(#mitb-head)" />
    <path class="edge" d="M376 212H114" stroke-dasharray="7 5" marker-end="url(#mitb-head)" />
    <text class="edge-label" x="245" y="71">1. pay £100 to Alice</text>
    <text class="edge-label" x="515" y="115">2. pay £9,000 to mule</text>
    <text class="edge-label" x="515" y="159">3. done</text>
    <text class="edge-label" x="245" y="203">4. paid £100 to Alice</text>
    <g class="node node--proc"><rect x="60" y="6" width="100" height="40" rx="8" /><text x="110" y="26">you</text></g>
    <g class="node node--call"><rect x="295" y="6" width="170" height="40" rx="8" /><text x="380" y="26">infected browser</text></g>
    <g class="node node--muted"><rect x="600" y="6" width="100" height="40" rx="8" /><text x="650" y="26">bank</text></g>
    <g class="node node--ok"><rect x="80" y="244" width="600" height="36" rx="8" /><text x="380" y="262">defence: a separate device shows what the bank got</text></g>
  </svg>
  <figcaption>Man-in-the-browser: the screen you trust is drawn by the attacker</figcaption>
</figure>

Since your PC cannot be trusted to show you the truth, prudent banks make you confirm at least the last digits of any new payee's account number on a separate device: a CAP reader in sign mode, a dedicated token with a screen, or a phone. PSD2's **dynamic linking** rule now requires the authentication code to be bound to the amount and payee in the EU.

Since 2020, coordinated police operations have taken down much of the old PC malware infrastructure (Emotet in 2021, Qakbot in 2023, Operation Endgame in 2024), and Office has blocked macros in files from the Internet by default since 2022. The fight moved to phones: Android banking trojans abuse accessibility permissions to read the screen, draw fake login pages over real apps, intercept codes and even drive the genuine banking app on the victim's own phone, which defeats device binding. Meanwhile scam callers "from the bank" talk victims into installing remote-access tools, and infostealers take session cookies so that no login is needed at all.

## Phones as second factors

The other mid-2000s answer was the customer's phone: "If you really want to send $7,500 to Russian Real Estate LLC, enter 4716." That looks like CAP's sign mode with a nicer interface, but the phone number is only as safe as the phone company:

- **SIM swap**: in 2007, soon after South African banks adopted SMS codes, crooks got a new SIM for a charity finance officer's number and emptied the account. The phone company was unsympathetic: it sells airtime, not authentication. The attack spread to Nigeria, then the US, first against social media accounts and then crypto exchanges.
- **Insiders**: in 2019 a US carrier's contractor helped a gang steal $2m from 29 victims; in 2020 researchers tried SIM swaps at five US carriers and found them easy, because staff authenticated callers by recent calls or top-ups that an attacker can create. Gangs also bribe or hack customer service staff.
- **SS7** abuse let attackers in Germany and the UK intercept codes remotely through the phone network's signalling.

More on these in [Passwords & recovery]({{ site.baseurl }}{% link _sec/03-07-passwords-and-recovery.md %}). Some countries push back: China requires ID to buy a SIM, and India requires a biometric check and makes phone companies partly liable for SIM swaps.

Second factors also rely on the **two channels being independent**. As the book warned in 2007, if you bank in a phone app and approve payments in another app on the same phone, malware that roots the phone may control both. In 2020 European banking regulators accepted two apps on one phone if they use **runtime application self-protection** (RASP), essentially code obfuscation. The book argues this makes engineers wince: obfuscation has a poor history in copy protection and DRM, a break can come at any time, and an attacker may simply hook the network stack and read the authentication exchange without breaking the RASP at all.

| Second factor | Resists | Weak against |
|---|---|---|
| SMS code | password-only phishing | SIM swap, SS7, real-time phishing, phone malware |
| CAP reader (sign mode) | man-in-the-browser, if you check the digits | real-time phishing for login codes, mugging |
| approval in the bank app | SIM swap; shows payee and amount | malware on the same phone, scammers who talk you into approving |
| passkey ([Managers and passkeys]({{ site.baseurl }}{% link _sec/03-11-managers-and-passkeys.md %})) | all phishing of the login | malware after login, social engineering of payments |

PSD2's strong customer authentication made two factors universal for EU banking, so crooks get plenty of practice against them. The direction since 2020 is away from SMS, towards app approvals bound to a registered device and towards passkeys; Singapore's major banks, for example, phased out SMS one-time codes for logins in 2024. As logins harden, crooks increasingly skip them and talk the customer into making the payment instead, which is the next module.

> **Key idea:** every bank login defence has been beaten in turn: passwords by phishing, codes by real-time relays and SIM swaps, the browser by malware. What works is to bind approval to the actual payee and amount on a channel the attacker does not control, and to break the chain later at the mule and cash-out.
