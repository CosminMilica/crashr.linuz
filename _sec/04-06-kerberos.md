---
title: "Kerberos & beyond"
order: 6
level: protocols
summary: "How Kerberos issues tickets, how it is attacked in real Windows networks, OAuth and OpenID Connect as today's introducers, key management and protocol verification."
topics: ["Kerberos", "OAuth", "OpenID Connect", "formal methods"]
takeaways:
  - "Kerberos splits the KDC into an authentication and a ticket granting server; type your password once, the TGT does the rest."
  - "Timestamps fix Needham-Schroeder but need clocks within about five minutes, and the KDC is trusted with everything."
  - "Real attacks target keys and tickets: Kerberoasting, AS-REP roasting, pass-the-ticket, golden and silver tickets."
  - "OAuth is delegation and OIDC adds sign-in; use the code flow with PKCE and watch for consent and device-code phishing."
  - "Do not design your own protocol: use a reviewed standard, because proofs cover only what was modelled."
---

## Kerberos

**Kerberos**, from MIT, is the most important practical descendant of Needham-Schroeder. It is the standard network login in Windows (Active Directory) and is used on Linux too, for example by [NFS with `sec=krb5`]({{ site.baseurl }}{% link _modules/12-06-nfs.md %}). Instead of one trusted server it has two, together called the key distribution centre (KDC):

- the **authentication server** (AS), where users log in;
- the **ticket granting server** (TGS), which hands out tickets for resources such as file servers and printers.

The split makes administration scale: HR can register users while each department manages its own servers. A full login looks like this (Kerberos version 5, simplified):

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 424" role="img" aria-label="The client derives key KA from the password and asks the authentication server for a ticket for the ticket granting server. The AS returns a ticket granting ticket and session key KAT encrypted under KA. The client sends the TGT and a timestamped authenticator to the TGS asking for service B, and gets back a service ticket and key KAB encrypted under KAT. The client presents the service ticket and an authenticator under KAB to service B, which answers with the timestamp under KAB and grants access.">
    <defs><marker id="krb-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M95 46V420" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M285 46V420" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M475 46V420" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M665 46V420" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M99 130H281" marker-end="url(#krb-head)" />
    <path class="edge" d="M281 174H99" marker-end="url(#krb-head)" />
    <path class="edge" d="M99 218H471" marker-end="url(#krb-head)" />
    <path class="edge" d="M471 262H99" marker-end="url(#krb-head)" />
    <path class="edge" d="M99 306H661" marker-end="url(#krb-head)" />
    <path class="edge" d="M661 350H99" marker-end="url(#krb-head)" />
    <text class="edge-label" x="190" y="121">1. A, TGS</text>
    <text class="edge-label" x="190" y="165">2. TGT, {K<tspan baseline-shift="sub" font-size="10">AT</tspan>}K<tspan baseline-shift="sub" font-size="10">A</tspan></text>
    <text class="edge-label" x="190" y="209">3. TGT, {A, T<tspan baseline-shift="sub" font-size="10">A</tspan>}K<tspan baseline-shift="sub" font-size="10">AT</tspan>, B</text>
    <text class="edge-label" x="190" y="253">4. ticket<tspan baseline-shift="sub" font-size="10">B</tspan>, {K<tspan baseline-shift="sub" font-size="10">AB</tspan>}K<tspan baseline-shift="sub" font-size="10">AT</tspan></text>
    <text class="edge-label" x="190" y="297">5. ticket<tspan baseline-shift="sub" font-size="10">B</tspan>, {A, T<tspan baseline-shift="sub" font-size="10">A</tspan>}K<tspan baseline-shift="sub" font-size="10">AB</tspan></text>
    <text class="edge-label" x="190" y="341">6. {T<tspan baseline-shift="sub" font-size="10">A</tspan>}K<tspan baseline-shift="sub" font-size="10">AB</tspan></text>
    <g class="node node--proc"><rect x="45" y="6" width="100" height="40" rx="8" /><text x="95" y="26">client A</text></g>
    <g class="node node--muted"><rect x="235" y="6" width="100" height="40" rx="8" /><text x="285" y="26">AS</text></g>
    <g class="node node--muted"><rect x="425" y="6" width="100" height="40" rx="8" /><text x="475" y="26">TGS</text></g>
    <g class="node node--ok"><rect x="610.5" y="6" width="109" height="40" rx="8" /><text x="665" y="26">service B</text></g>
    <g class="node node--proc"><rect x="1" y="60" width="206" height="32" rx="8" /><text x="104" y="76">login: password → K<tspan baseline-shift="sub" font-size="10">A</tspan></text></g>
    <g class="node node--ok"><rect x="589" y="374" width="152" height="32" rx="8" /><text x="665" y="390">access granted</text></g>
  </svg>
  <figcaption>Log in once with the AS, then get a ticket from the TGS for each service</figcaption>
</figure>

| Item | Contains | Encrypted under |
|---|---|---|
| K<sub>A</sub> | Alice's long-term key, derived from her password | never sent |
| TGT (ticket granting ticket) | A, session key K<sub>AT</sub>, time, lifetime | the TGS's own key |
| ticket<sub>B</sub> (service ticket) | A, session key K<sub>AB</sub>, time, lifetime | service B's long-term key |
| authenticator | A, timestamp T<sub>A</sub> | the session key it accompanies |

Alice types her password once; after that the TGT gets her tickets for everything else until it expires. Steps 5 and 6 are exactly the end of the timestamped protocol in [Key distribution]({{ site.baseurl }}{% link _sec/04-05-key-distribution.md %}): B decrypts the ticket, gets K<sub>AB</sub>, checks Alice's timestamp, and proves itself by sending the timestamp back under K<sub>AB</sub>.

Timestamps fix Needham-Schroeder's revocation problem, but nothing is free:

- **Clocks** must agree. Implementations typically accept only about five minutes of skew, so [time synchronization]({{ site.baseurl }}{% link _modules/07-05-system-time.md %}) becomes a security dependency, and an attacker who can move a clock may stretch a ticket's life.
- **The KDC is trusted with everything.** It can read or forge any session, and whoever compels or compromises it can too. Protocols that trust a third party less use public-key cryptography, covered in the Cryptography section.

## Kerberos attacks in practice

The book stops at the protocol. In real Active Directory networks, attackers rarely break Kerberos itself; they abuse its keys and tickets. These are the attacks every defender should know:

| Attack | What it exploits | Defence |
|---|---|---|
| **Kerberoasting** | any user may request a service ticket; it is encrypted with a key derived from the service account's password, so it can be cracked offline | long random service passwords or managed service accounts, AES only (no RC4), alert on bursts of ticket requests |
| **AS-REP roasting** | accounts with pre-authentication disabled: anyone gets a reply encrypted under the user's key, crackable offline | keep pre-authentication on for every account |
| **Pass-the-ticket** | tickets stolen from a machine's memory work from another machine | limit where admins log in, protect memory (e.g. Credential Guard), short lifetimes |
| **Golden ticket** | with the TGS's own key (the `krbtgt` account), forge a TGT for anyone, with any rights | guard domain controllers like crown jewels; after a compromise, reset `krbtgt` twice |
| **Silver ticket** | with a service's key, forge tickets for that service; the KDC never sees them | strong service keys, validate the privilege data in tickets |

Note the pattern: every attack is about **key management**, and two of them are the old offline password-guessing problem from the People section in a new form. **Pre-authentication**, where the client must first send a timestamp encrypted under its key, exists precisely so that strangers cannot collect material encrypted under your password.

## OAuth and OpenID Connect

On the web, the "third party introduces two principals" pattern now usually means **OAuth 2.0** and **OpenID Connect** (OIDC).

- **OAuth** is for *delegation*: you let a scheduling app write to your Google calendar. The app sends you to Google, you log in and consent, and the app gets a short-lived **access token** for the calendar. OAuth was not designed for logging users in.
- **OIDC** is a profile of OAuth for *authentication*: "Sign in with Google". The identity provider issues a signed **ID token** saying who you are.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 418" role="img" aria-label="The browser asks the app to log in. The app redirects it to the identity provider with its client ID, a state value and a PKCE challenge. The user signs in and consents. The identity provider redirects the browser back to the app with a one-time code and the state. The app exchanges the code plus the PKCE verifier directly with the identity provider for an ID token and optionally an access token, checks the token, and logs the user in.">
    <defs><marker id="oidc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M126.667 46V414" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M380 46V414" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M633.333 46V414" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M130.667 80H376" marker-end="url(#oidc-head)" />
    <path class="edge" d="M376 124H130.667" marker-end="url(#oidc-head)" />
    <path class="edge" d="M130.667 168H629.333" marker-end="url(#oidc-head)" />
    <path class="edge" d="M629.333 212H130.667" marker-end="url(#oidc-head)" />
    <path class="edge" d="M130.667 256H376" marker-end="url(#oidc-head)" />
    <path class="edge" d="M384 300H629.333" marker-end="url(#oidc-head)" />
    <path class="edge" d="M629.333 344H384" marker-end="url(#oidc-head)" />
    <text class="edge-label" x="253.333" y="71">1. log in</text>
    <text class="edge-label" x="253.333" y="115">2. redirect (state, PKCE)</text>
    <text class="edge-label" x="520" y="159">3. sign in + consent</text>
    <text class="edge-label" x="520" y="203">4. redirect: code, state</text>
    <text class="edge-label" x="253.333" y="247">5. code</text>
    <text class="edge-label" x="506.667" y="291">6. code + PKCE verifier</text>
    <text class="edge-label" x="506.667" y="335">7. ID token (+ access token)</text>
    <g class="node node--proc"><rect x="76.6667" y="6" width="100" height="40" rx="8" /><text x="126.667" y="26">browser</text></g>
    <g class="node node--muted"><rect x="330" y="6" width="100" height="40" rx="8" /><text x="380" y="26">app (RP)</text></g>
    <g class="node node--ok"><rect x="542.833" y="6" width="181" height="40" rx="8" /><text x="633.333" y="26">identity provider</text></g>
    <g class="node node--ok"><rect x="232" y="368" width="296" height="32" rx="8" /><text x="380" y="384">check token: you are logged in</text></g>
  </svg>
  <figcaption>OpenID Connect: the identity provider introduces you to the app, much as Kerberos's KDC does</figcaption>
</figure>

| Kerberos | OAuth / OIDC |
|---|---|
| KDC (AS + TGS) | authorization server / identity provider |
| TGT | the provider's login session, or a refresh token |
| service ticket | access token |
| ticket lifetime | short-lived tokens, renewed with refresh tokens |
| authenticator with timestamp | PKCE verifier, `state` and `nonce` values against replay and injection |

The book warns that OAuth is complex, built around browser redirects and cookies, and that its tokens are not strongly bound to clients. Current practice (the OAuth security best current practice, RFC 9700, 2025) answers some of that: use the authorization code flow with PKCE for every client, drop the old implicit flow, register exact redirect URLs, and, where the risk justifies it, use **sender-constrained** tokens (DPoP or mutual TLS) so a stolen token is useless elsewhere. Common attacks today:

- **consent phishing**: a malicious app asks you to grant it broad access to your mail or files;
- **device code phishing**: you are tricked into typing a code that logs the attacker's device into your account;
- **stolen tokens**: a leaked refresh token works until revoked, with no password or second factor needed.

## Practical key management

Protocols like Kerberos manage working keys, but someone must manage the long-term keys underneath: the passwords of a large workforce and the keys of a huge number of devices. Key management is hard and usually left as an afterthought. Decide up front:

| Question | Think about |
|---|---|
| how many keys, and for what | one key, one purpose |
| how they are generated | real randomness, enough entropy behind each key |
| how long they live | expiry and rotation, and room for next year's features |
| where they are stored | hardware security modules (HSMs) in banking; today often a cloud key management service with envelope encryption |
| how they are destroyed | old copies, backups, logs |
| how you recover from a compromise | revocation and re-keying, which there is no standard way to do |

NIST SP 800-57 is the usual checklist. Public-key cryptography and HSMs simplify some of this, and bring their own subtle failure modes.

## Design assurance

Since protocols fail in subtle ways, researchers apply **formal methods**: prove a protocol right, or find an attack.

- **BAN logic** (Burrows, Abadi and Needham) reasons about what a principal may believe after seeing certain messages.
- **Model checkers** search every interleaving of messages. In 1995 Gavin Lowe found a middleperson attack on the *public-key* Needham-Schroeder protocol, 17 years after it was published, and used a model checker (FDR, for the CSP language) to show that adding Bob's name to one message fixes it.
- **Theorem provers and protocol verifiers** such as Isabelle, ProVerif and Tamarin. Today these are used during design: TLS 1.3 (2018) and 5G authentication were both analyzed this way, and the analyses found real issues.

Formal methods force designers to state every assumption. But proofs cover only what was modelled. Larry Paulson verified SSL/TLS with Isabelle in 1998, and about one TLS security bug a year has been found since, none in the verified core: they were in features added later and in implementations, such as timing attacks.

<figure class="stack">
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">Where bugs are found</span><span class="stack-mode">not verified</span></div>
    <ul><li>Assumptions about the environment</li><li>Implementation bugs and side channels</li><li>Features and options added later</li></ul>
  </div>
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Verified core protocol</span><span class="stack-mode">proved</span></div>
    <ul><li>Message flow</li><li>Secrecy and authentication goals</li></ul>
  </div>
  <figcaption>A proof tells attackers where not to bother looking</figcaption>
</figure>

**Robust design** is mostly about being explicit:

- Each message means one thing, from its content alone, not from its context: put the principals' names and the protocol's purpose in it.
- Encodings are unambiguous: it is always clear what is a name, an address, a timestamp.
- Know where your freshness comes from: counter, timestamp or random challenge.
- Parse defensively, so the protocol cannot be used to attack the software that handles it.
- Randomness helps at other layers too, making cryptanalysis, side-channel and physical attacks harder.

The book's closing advice: don't design your own protocol. Use a well-reviewed standard (TLS 1.3, WebAuthn, Kerberos with modern ciphers), or get a specialist and publish your design for review. Even experts get the first version wrong, and fixing it before deployment is far cheaper.

> **Key idea:** Kerberos fixes Needham-Schroeder with timestamps and tickets, and OAuth/OIDC carry the same "trusted introducer" idea to the web. Real attacks target the keys and tokens around these protocols, and proofs cover only what was modelled.
