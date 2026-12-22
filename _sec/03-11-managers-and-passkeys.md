---
title: "Managers and passkeys"
order: 11
level: psychology
summary: "Password managers and their trade-offs, why passwords have been so hard to replace, and how passkeys finally do it."
topics: ["password managers", "FIDO2", "passkeys", "single sign-on"]
takeaways:
  - "A password manager makes each password random and unique, and fills it only on the saved site, which is a phishing check."
  - "Managers put everything in one basket, so plan and test backup and recovery."
  - "A passkey is a per-site key pair whose private half never leaves your authenticator; the server stores only the public key."
  - "Passkeys defeat phishing, cracking and stuffing, but synced passkeys are only as safe as the cloud account recovery."
  - "Passkeys do not end the weakest-door problem: a password or SMS fallback is what attackers will ask for."
---

## Password managers

Single sign-on products that remember passwords have existed since the 1980s; with the web they became mass-market, and browsers then built the same thing in for free. Letting a manager pick a **random, unique password** for each site and fill it in is a pragmatic way to live with passwords.

| | Browser's built-in manager | Separate password manager |
|---|---|---|
| cost and setup | free, already there | extra product to choose and trust |
| sync | across the vendor's devices | across platforms and browsers |
| extras | breach alerts, password generator | generator, reuse reports, breach alerts, sharing, controlled backup and export |
| main risk | no master password by default on some setups | quality varies; one product holds everything |

Benefits:

- **No reuse.** A breach at one site no longer opens the others.
- **Phishing resistance.** A manager fills a password only on the site it was saved for, so it stays silent on `bank-secure-login.example`. That is a security check most people can't do reliably by eye.

Risks:

- **One basket.** A forgotten master password loses everything; malware that targets a popular product gets everything.
- **Product quality.** Research found hardware managers storing secrets in the clear, and the top five software managers had serious flaws in autofill and subdomain matching. In 2022 attackers stole LastPass customers' encrypted vault backups; vaults with weak master passwords became crackable offline, and some unencrypted data such as site addresses leaked directly.

Many banks tried to block managers, for example with `autocomplete="off"`. The book argues this makes most customers pick weaker passwords and switches off the manager's phishing check; one bank had to back down within a day after customer complaints. Modern browsers largely ignore that attribute on login forms, and NIST's current guidance says services must allow password managers and autofill.

The book's author describes his own mix: low-value passwords stored in different browsers for different purposes, important ones typed by hand and always reached through bookmarks.

> **Note:** plan backup and recovery, and test it. What happens when your laptop dies, your phone dies, someone hijacks your phone number, or you fall ill and someone else must manage your affairs? Today's managers and platforms offer emergency-access and legacy-contact features; a printed recovery sheet kept with your will also works. A notebook labelled "passwords" in your bag does not.

## Why passwords are so hard to replace

Phones and keyboard-less devices give a chance to drop passwords, and some services tried:

- **App-only banks** let you protect the phone however you like, but use email to sign in a new phone, so a takeover means stealing the phone, the email password, or a recovery answer.
- **Messaging apps** that sign you in by SMS move the risk to phone takeover: SIM swap, malware, phone network attacks, plain theft.

Recovery usually ends in an email loop or a call centre, so things change less than they seem.

In 2012, Joe Bonneau and colleagues scored dozens of proposed replacements against the qualities that matter:

| Group | Qualities |
|---|---|
| usability | nothing to carry, easy to learn, quick, few errors, easy recovery |
| deployability | cheap per user, works with existing servers and browsers, open, mature |
| security | resists observation, guessing, theft, phishing, leaks from other sites, malware, targeted impersonation |

No scheme beat passwords on everything; each gain cost some of the ease, efficiency and cheapness of passwords. The schemes with a net benefit were mostly **single sign-on**, which is why "log in with Google" (now built on OpenID Connect) spread despite the privacy cost. Government single sign-on has struggled: the UK's Verify was shut down in 2023. Apple's 2019 sign-in service, which can hide your email address from the site, shows how privacy now depends on platform battles fought for other reasons.

Other routes:

- **Hardware tokens.** Bank card readers that sign logins rated well, and regulators in several countries require two-factor login for banking. Firms targeted by states give staff security keys: Google reported in 2018 that no employee account had been phished since it required them.
- **Biometrics.** Fingerprint and face unlock became normal on phones. The old triad "something you have, know or are" has a cynical twin: "something you had once, something you've forgotten, something you once were". Both tokens and biometrics were usually layered on top of a password, which remained the fallback.
- **Devices with no interface.** They can't have a password at all, and often trust the first device that talks to them (**trust on first use**, the "resurrecting duckling" model).

## Passkeys

The big change since the book is **FIDO2**: the **WebAuthn** browser standard plus the **CTAP** protocol for authenticators. A **passkey** is a FIDO2 credential: a key pair created for one site, whose private half never leaves your authenticator (phone, laptop or security key).

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 180" role="img" aria-label="The website sends a random challenge to the browser. The browser passes the challenge and the site's origin to the authenticator, which you unlock with your face, fingerprint or PIN. The authenticator signs with the private key for that origin and the signature goes back to the website, which checks it with the stored public key.">
    <defs><marker id="passkey-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 60H203" marker-end="url(#passkey-head)" />
    <path class="edge" d="M355 60H407" marker-end="url(#passkey-head)" />
    <path class="edge" d="M633 60H581" marker-end="url(#passkey-head)" />
    <path class="edge" d="M494 80V140H76V82" marker-end="url(#passkey-head)" />
    <text class="edge-label" x="177" y="24">challenge</text>
    <text class="edge-label" x="381" y="24">+ origin</text>
    <text class="edge-label" x="607" y="24">unlock</text>
    <text class="edge-label" x="285" y="164">signature from the key for this origin</text>
    <g class="node node--proc"><rect x="1" y="40" width="150" height="40" rx="8" /><text x="76" y="60">website</text></g>
    <g class="node node--muted"><rect x="205" y="40" width="150" height="40" rx="8" /><text x="280" y="60">browser</text></g>
    <g class="node node--ok"><rect x="409" y="40" width="170" height="40" rx="8" /><text x="494" y="60">authenticator</text></g>
    <g class="node node--muted"><rect x="635" y="40" width="124" height="40" rx="8" /><text x="697" y="60">face, PIN</text></g>
  </svg>
  <figcaption>The browser, not the user, tells the authenticator which site is asking</figcaption>
</figure>

Why this fixes most of what earlier modules describe:

- **Phishing-resistant.** The browser reports the real origin. A look-alike site gets no signature it can use, and a real-time relay gets a signature for the wrong origin. There is nothing for the user to type or misjudge.
- **Nothing worth stealing on the server.** The site stores only a public key, so a breach gives attackers nothing to crack or stuff elsewhere.
- **No guessing, no reuse.** Every key is random and per site.
- **Local unlock.** The face, fingerprint or PIN stays on the device; it only unlocks the key.

| Kind | Where the key lives | Trade-off |
|---|---|---|
| **synced passkey** | in a cloud keychain, copied to your devices | survives a lost phone; as safe as the cloud account and its recovery |
| **device-bound passkey** | in one security key or chip, never copied | strongest; needs a second registered key as backup |

Apple, Google and Microsoft committed to passkeys in 2022. Apple syncs them through iCloud Keychain and Google through Google Password Manager; Microsoft supports them in Windows Hello and for its own accounts, and now creates new consumer accounts without a password by default. Third-party password managers store and sync them too. To use a phone's passkey on another computer, you scan a QR code and the phone proves it is nearby over Bluetooth, which stops remote relaying. NIST's 2025 guidance accepts synced passkeys for its middle assurance level (AAL2) and requires device-bound, phishing-resistant authenticators for the highest (AAL3).

> **Note:** passkeys don't end the weakest-door problem. If an account still accepts a password or an SMS code as a fallback, attackers simply ask for that. Recovery of the cloud account that syncs your passkeys becomes the new target, and malware that steals session cookies after login bypasses any login method.

## Proving who you are, offline

Finally, plan how to identify people who use data protection law to ask for a copy of their data. In 2019 a researcher sent 150 such requests to companies pretending to be his fiancée. Many sensibly asked her to log in, but about a quarter accepted just an email address or phone number, and some more accepted easily forged ID; he received her card number, social security number and mother's maiden name, and one firm she'd never dealt with sent a list of her leaked accounts and passwords. Under the GDPR you normally have one month to answer, so design the procedure in advance. Ask yourself: if you abolish passwords and a former customer says their phone was stolen, what then? And how do you identify people who were never your customers?

> **Key idea:** a password manager makes passwords random and unique, and only fills them on the right site. Passkeys go further: the browser binds each login to the real site and the server keeps only a public key, which defeats phishing, cracking and stuffing. The weak point moves to fallbacks and account recovery.
