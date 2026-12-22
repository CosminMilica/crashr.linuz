---
title: "Phishing & opsec"
order: 6
level: psychology
summary: "How phishing grew from crude bank fakes to real-time MFA relays, why passkeys stop it, and how to train staff that secrets stay secret."
topics: ["phishing", "adversary-in-the-middle", "passkeys", "opsec"]
takeaways:
  - "Volume phishing is cheap and generic, spear phishing is researched per victim; generative AI has largely closed that gap."
  - "An adversary-in-the-middle proxy relays SMS and app codes in real time, and push bombing wears down approvers."
  - "Passkeys and FIDO2 keys sign a challenge that includes the site origin, so a fake site gets nothing usable."
  - "Passkeys protect the login only: stolen session cookies and help-desk resets can still bypass them."
  - "Opsec rules stick when explained and embedded socially, like a callback rule; no technology reliably detects lies."
---

## Phishing replaced the phone

Pretext phone calls were the social engineering of the 20th century; **phishing** is the main one of the 21st. Both criminals and intelligence agencies use it, against your staff and your customers. Customers are the harder group: they assume you are hustling them, ignore your warnings and take the easiest path. You also can't design only for the average user, because a system that people with dyslexia or poor English can't use safely brings legal trouble. **Make the safest way to use your system also the easiest.**

| When | What happened |
|---|---|
| 1990 | first "password fishing": altered terminals collect Unix logins |
| 1996 | "phishing" named, for stolen AOL passwords. In a study the same year, 138 of 336 students emailed their password to a fake "validation" request, and very few reported it |
| 2003 | first phishing against banks: crude fake sites, bad English, greedy requests for PINs |
| about 2008 | better psychology: copies of real bank emails with only the links changed, or "thanks for adding a new email address" to make you log in and complain. State spies use the same crimeware |
| about 2015 | bank losses stabilise thanks to two-factor login, better spam filtering in webmail, and back-end fraud engines that spot cash-out patterns. Crooks move on to shops, then gift cards |
| 2020 | a gang phones Twitter staff, gets into internal tools and tweets a bitcoin scam from famous accounts |

## Volume versus targeted

| | Volume phishing | Targeted (spear) phishing |
|---|---|---|
| Goal | botnet machines, bank logins, gift cards | a specific firm, executive or official |
| Budget per victim | at most a few cents | weeks or months of research |
| Lure | generic: "your parcel", "your account" | personal: names, colleagues, real projects |
| Used by | mass crime gangs | ransomware gangs, fraudsters chasing a CFO, spies |

Cormac Herley argues that this gap is one reason cybercrime isn't worse: mass attacks can't afford care, and careful attacks can't scale. New techniques also take years to spread: a 2007 paper showed how to personalise phishing automatically from social networks, and crooks first used the idea at scale in 2016, with names and job titles scraped from LinkedIn.

> **Note:** generative AI has largely closed that gap since 2020. Fluent, personalised lures in any language now cost almost nothing, so bad grammar is no longer a useful warning sign.

## Phishing today: beating one-time codes

Since the book, phishing has become an industry. **Phishing kits** and **phishing-as-a-service** rent out ready-made fake login pages, hosting and dashboards. The most important change is the **adversary-in-the-middle** (AitM) proxy, such as the open-source Evilginx: the fake site passes everything through to the real one in real time.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 260" role="img" aria-label="A lure email sends the victim to a phishing proxy. The victim types a password and one-time code, which the proxy relays live to the real site. The real site returns a session cookie, which the proxy keeps. The attacker uses the stolen cookie to log in to the real site as the victim.">
    <defs><marker id="phish-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M71 54V98" marker-end="url(#phish-head)" />
    <path class="edge" d="M142 112H298" marker-end="url(#phish-head)" />
    <path class="edge" d="M482 112H617" marker-end="url(#phish-head)" />
    <path class="edge" d="M617 134H482" marker-end="url(#phish-head)" />
    <path class="edge" d="M390 146V208" marker-end="url(#phish-head)" />
    <path class="edge" d="M482 232H689V148" marker-end="url(#phish-head)" />
    <text class="edge-label" x="100" y="80">click</text>
    <text class="edge-label" x="220" y="104">password + OTP</text>
    <text class="edge-label" x="549" y="104">relayed live</text>
    <text class="edge-label" x="549" y="152">session cookie</text>
    <text class="edge-label" x="446" y="182">kept</text>
    <text class="edge-label" x="585" y="224">logs in as victim</text>
    <g class="node node--muted"><rect x="1" y="10" width="140" height="44" rx="8" /><text x="71" y="32">lure email</text></g>
    <g class="node node--proc"><rect x="1" y="100" width="140" height="44" rx="8" /><text x="71" y="122">victim</text></g>
    <g class="node node--call"><rect x="300" y="100" width="180" height="44" rx="8" /><text x="390" y="122">phishing proxy</text></g>
    <g class="node node--ok"><rect x="619" y="100" width="140" height="44" rx="8" /><text x="689" y="122">real site</text></g>
    <g class="node node--call"><rect x="300" y="210" width="180" height="44" rx="8" /><text x="390" y="232">attacker</text></g>
  </svg>
  <figcaption>An AitM proxy relays the one-time code and keeps the session cookie</figcaption>
</figure>

Because the victim really logs in, an SMS or app code doesn't help: the proxy relays it within seconds and keeps the logged-in session. Other techniques that grew after 2020:

| Technique | How it works | Real case |
|---|---|---|
| **MFA fatigue** (push bombing) | flood the victim with login approval prompts, then message them as "IT" until they tap approve | Uber, 2022 |
| **Help-desk vishing** | phone the help desk as an employee and get the password or MFA device reset | MGM Resorts, 2023 |
| **Deepfake CEO fraud** | clone a boss's voice or face for a call that orders an urgent transfer | a Hong Kong employee of the engineering firm Arup paid out about US$25 million in 2024 after a video call with a deepfaked CFO and colleagues |
| **Smishing and quishing** | lures in text messages or QR codes, which skip email filters and land on phones | waves of fake parcel-delivery and road-toll texts |

## The defence: phishing-resistant login

Training people to spot fakes fails against a perfect copy. The strong fix is technical: an authenticator that **checks the website's address itself**. **FIDO2/WebAuthn** security keys and **passkeys** sign a challenge that includes the site's origin, so a key made for `examplebank.com` gives nothing usable to `examplebank.secure-login.com`. There is no code for the victim to type, so nothing to relay.

| Login factor | Against an AitM proxy | Against push bombing |
|---|---|---|
| password | relayed | n/a |
| SMS or app one-time code | relayed in real time | n/a |
| push approval | approved by the victim on the fake site | falls if the user taps "approve" |
| push with number matching | still relayable | much harder: the user must type a number shown on the real login screen |
| **FIDO2 key or passkey** | **fails: bound to the real origin** | **nothing to approve** |

Google reported that after it required security keys for all staff in 2017, it had no confirmed takeovers of employee work accounts by phishing. A 2022 US government memo (OMB M-22-09) told federal agencies to move their staff to phishing-resistant MFA, and passkeys are now supported by the major platforms and browsers. The same idea protects admins: OpenSSH supports FIDO keys (see [SSH]({{ site.baseurl }}{% link _modules/10-03-ssh.md %})). The passwords part of this section covers authentication in depth.

> **Note:** passkeys protect the login, not what happens around it. A stolen session cookie, a help-desk reset, or a weak account recovery path can still bypass them, so harden those too.

## Opsec: keeping secrets inside

**Operational security** (opsec) means stopping staff from being talked into revealing secrets. Valuable secrets need few people with access, clear rules on what can be discussed with whom, and above all rules that are explained and **socially embedded**, not just written down.

| Practice | Example |
|---|---|
| **callback rule** | a health service told staff to discuss records only after calling back a number from the internal directory, never one the caller gave. Once staff caught a few fake calls, they talked about it and the rule stuck |
| **social norm instead of hardware** | a tech firm with tailgating intruders didn't install turnstiles; it made a norm that whoever holds a door for you sees your badge, and the CEO repeated it at all-hands meetings |
| **train the top** | senior people (in banks, the traders) are the hardest to train, so leaders must set the example |
| **paper and trash** | don't leave sensitive papers on desks or throw them away whole; a UK Prime Minister's office "hack" was really papers taken from a pollster's rubbish |
| **design out disclosure** | if staff must never reveal something, build the system so they can't, or so it needs a second person |

Staff have only a limited **compliance budget**, the time they will spend on security tasks that don't help their real work. Spend it on the rules that matter.

> **Note:** large field studies since the book have found that simulated-phishing training brings little lasting benefit. Spend on phishing-resistant login and easy reporting first.

## Lie detection

Governments have spent heavily on lie detectors since 9/11. The **polygraph** measures stress through heart rate and skin conductance. The evidence for it is weak: in skilled hands it is a useful prop, but the skill does the work; with unskilled operators and low-stakes lies it is little better than chance. Research using motion capture and gaming cameras did slightly better than a polygraph, but no technology reliably detects lies, and claims that it does are junk science.

> **Note:** the EU AI Act has banned AI emotion recognition in workplaces and schools since February 2025.

A more productive approach is **machine learning on behaviour**: card fraud engines have scored transactions this way since the late 1990s. The poker bot Pluribus beat top professionals in 2019 using game theory alone, with no view of their faces. Statistics on behaviour also intrude less on privacy than monitoring bodies.

> **Key idea:** phishing evolved from crude fakes to real-time proxies that relay one-time codes, so user vigilance can't be the main defence. Use phishing-resistant login such as passkeys, verify through channels you choose, and embed opsec rules socially, not just on paper.
