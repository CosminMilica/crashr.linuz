---
title: "Relays & reflections"
order: 3
level: protocols
summary: "Password generators and two-factor codes, the MIG-in-the-middle relay, real-time phishing and its FIDO2 fix, and reflection attacks."
topics: ["two-factor", "middleperson", "real-time phishing", "reflection"]
takeaways:
  - "Real-time phishing relays SMS codes, app codes and push approvals, and push fatigue wears down the victim."
  - "A relay or reflection needs no key, only an honest principal who answers anything, like the MIGs relaying IFF challenges."
  - "Origin binding puts the real site origin into what is signed, so FIDO2 and passkeys fail against a look-alike site."
  - "Bind every response to who is answering: a reflect-proof reply carries the responder name."
  - "A correct answer in 20 ms only proves someone with the key is within about 3,000 km."
---

## Two-factor authentication

The most common challenge-response you meet is **two-factor authentication**. The classic form is a calculator-like password generator: the server shows a nonce, you type it and your PIN into the device, and you type back the digits it shows.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 286" role="img" aria-label="The server shows the user a nonce N. The user types N and their PIN into the password generator, which shows the first digits of N and PIN encrypted under key K. The user types those digits into the server, which computes the same value and lets them in.">
    <defs><marker id="otp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M126.667 46V282" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M380 46V282" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M633.333 46V282" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M130.667 80H376" marker-end="url(#otp-head)" />
    <path class="edge" d="M384 124H629.333" marker-end="url(#otp-head)" />
    <path class="edge" d="M629.333 168H384" marker-end="url(#otp-head)" />
    <path class="edge" d="M376 212H130.667" marker-end="url(#otp-head)" />
    <text class="edge-label" x="253.333" y="71">1. N</text>
    <text class="edge-label" x="506.667" y="115">2. N, PIN</text>
    <text class="edge-label" x="506.667" y="159">3. {N, PIN}<tspan baseline-shift="sub" font-size="10">K</tspan>  (first digits)</text>
    <text class="edge-label" x="253.333" y="203">4. {N, PIN}<tspan baseline-shift="sub" font-size="10">K</tspan></text>
    <g class="node node--proc"><rect x="76.6667" y="6" width="100" height="40" rx="8" /><text x="126.667" y="26">server S</text></g>
    <g class="node node--muted"><rect x="330" y="6" width="100" height="40" rx="8" /><text x="380" y="26">user U</text></g>
    <g class="node node--ok"><rect x="569.833" y="6" width="127" height="40" rx="8" /><text x="633.333" y="26">generator P</text></g>
    <g class="node node--ok"><rect x="28.1667" y="236" width="197" height="32" rx="8" /><text x="126.667" y="252">same result? log in</text></g>
  </svg>
  <figcaption>The human carries the challenge and the response between two machines that share K</figcaption>
</figure>

Simpler devices have no keyboard and encrypt a counter or the clock instead. Today the same idea mostly lives in phone apps, standardized as HOTP (counter-based, RFC 4226) and TOTP (time-based, RFC 6238), and in push notifications you approve. Banks also use **CAP** readers, where you insert your bank card and it does the crypto. They work: the US Defense Department reported in 2007 that its smartcard logon cut network intrusions by 46% in a year.

They are not foolproof. A robber with a knife can now check on the spot that you told him the right PIN. And, as the book predicted in 2008, phishers rewrote their scripts to relay codes in real time. The pattern is older than the web.

## The MIG in the middle

Military **identify-friend-or-foe** (IFF) systems were probably the first challenge-response protocols: air defence radar sends a challenge, friendly aircraft answer it with a key. The book retells a story from the South African Air Force in the late 1980s. Cuban MIGs waited until South African bombers raided Angola, then flew openly through the South African air defences and relayed their IFF challenges:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 374" role="img" aria-label="South African air defence challenges a MIG with N. The MIG relays N to Angolan radar, which sends it to a South African bomber. The bomber answers with N encrypted under the friendly key K, the answer is relayed back to the MIG, and the MIG replays it to South African air defence, which lets it pass as a friend.">
    <defs><marker id="mig-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M95 46V370" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M285 46V370" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M475 46V370" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M665 46V370" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M99 80H281" marker-end="url(#mig-head)" />
    <path class="edge" d="M289 124H471" stroke-dasharray="7 5" marker-end="url(#mig-head)" />
    <path class="edge" d="M479 168H661" marker-end="url(#mig-head)" />
    <path class="edge" d="M661 212H479" marker-end="url(#mig-head)" />
    <path class="edge" d="M471 256H289" stroke-dasharray="7 5" marker-end="url(#mig-head)" />
    <path class="edge" d="M281 300H99" marker-end="url(#mig-head)" />
    <text class="edge-label" x="190" y="71">1. N?</text>
    <text class="edge-label" x="380" y="115">2. N?</text>
    <text class="edge-label" x="570" y="159">3. N?</text>
    <text class="edge-label" x="570" y="203">4. {N}<tspan baseline-shift="sub" font-size="10">K</tspan></text>
    <text class="edge-label" x="380" y="247">5. {N}<tspan baseline-shift="sub" font-size="10">K</tspan></text>
    <text class="edge-label" x="190" y="291">6. {N}<tspan baseline-shift="sub" font-size="10">K</tspan></text>
    <g class="node node--proc"><rect x="27" y="6" width="136" height="40" rx="8" /><text x="95" y="26">SAAF defence</text></g>
    <g class="node node--call"><rect x="235" y="6" width="100" height="40" rx="8" /><text x="285" y="26">MIG</text></g>
    <g class="node node--call"><rect x="402.5" y="6" width="145" height="40" rx="8" /><text x="475" y="26">Angolan radar</text></g>
    <g class="node node--proc"><rect x="601.5" y="6" width="127" height="40" rx="8" /><text x="665" y="26">SAAF bomber</text></g>
    <g class="node node--call"><rect x="1" y="324" width="197" height="32" rx="8" /><text x="99.5" y="340">friend: let it pass</text></g>
  </svg>
  <figcaption>The enemy never learns K: it borrows a friendly aircraft that has it, in real time</figcaption>
</figure>

A former South African officer disputed the details (he said their IFF was not yet cryptographic then), but relay tricks like this were reported in Korea, Vietnam and the Middle East, and the story became folklore because it shows the attack so clearly. The relay needs no key. It needs a **live, honest principal** who has the key and answers whatever it is asked. The mathematician John Conway made the same joke about postal chess: play two grandmasters at once, one with white and one with black, pass their moves to each other, and you are sure of a draw.

## Real-time phishing

The keyless car relay in [Challenge & response]({{ site.baseurl }}{% link _sec/04-02-challenge-response.md %}) is the same attack. So is real-time phishing against one-time codes:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 374" role="img" aria-label="You type your user name and password into a phishing site, which forwards them to your bank. The bank sends a challenge, the site passes it to you, you compute the response with your device, and the site forwards the response to the bank, which opens a session for the attacker.">
    <defs><marker id="aitm-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M126.667 46V370" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M380 46V370" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M633.333 46V370" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M130.667 80H376" marker-end="url(#aitm-head)" />
    <path class="edge" d="M384 124H629.333" stroke-dasharray="7 5" marker-end="url(#aitm-head)" />
    <path class="edge" d="M629.333 168H384" marker-end="url(#aitm-head)" />
    <path class="edge" d="M376 212H130.667" marker-end="url(#aitm-head)" />
    <path class="edge" d="M130.667 256H376" marker-end="url(#aitm-head)" />
    <path class="edge" d="M384 300H629.333" stroke-dasharray="7 5" marker-end="url(#aitm-head)" />
    <text class="edge-label" x="253.333" y="71">1. user name, password</text>
    <text class="edge-label" x="506.667" y="115">2. user name, password</text>
    <text class="edge-label" x="506.667" y="159">3. code challenge N</text>
    <text class="edge-label" x="253.333" y="203">4. N</text>
    <text class="edge-label" x="253.333" y="247">5. response R</text>
    <text class="edge-label" x="506.667" y="291">6. R</text>
    <g class="node node--proc"><rect x="76.6667" y="6" width="100" height="40" rx="8" /><text x="126.667" y="26">you</text></g>
    <g class="node node--call"><rect x="307.5" y="6" width="145" height="40" rx="8" /><text x="380" y="26">phishing site</text></g>
    <g class="node node--proc"><rect x="578.833" y="6" width="109" height="40" rx="8" /><text x="633.333" y="26">your bank</text></g>
    <g class="node node--call"><rect x="512.333" y="324" width="242" height="32" rx="8" /><text x="633.333" y="340">session for the attacker</text></g>
  </svg>
  <figcaption>Real-time phishing: one-time codes are relayed as fast as you type them</figcaption>
</figure>

Since the book was written this became industrial. **Adversary-in-the-middle** phishing kits such as Evilginx and EvilProxy proxy the whole real login page, relay every factor, and steal the session cookie the bank sets at the end. Here is how common second factors fare against a live relay:

| Second factor | Relayed by a real-time phishing site? |
|---|---|
| SMS code | yes, and also open to SIM swap |
| app code (TOTP) | yes |
| push "approve?" | yes, plus **push fatigue**: spam prompts until the victim taps yes (as in the 2022 Uber breach); number matching helps |
| transaction signing (CAP on the payee's account number) | partly: it binds the payee, but only the digits the user actually checks |
| **FIDO2 / WebAuthn**, passkeys | no: the signature is bound to the site's origin |

**Origin binding** is the fix the old devices lacked. With WebAuthn the browser, not the user, puts the page's real origin into the data the authenticator signs, and each credential is scoped to one site. A look-alike domain either finds no credential at all or gets a signature for the wrong origin, which the bank rejects. Passkeys, synced FIDO credentials, have been supported by the major platforms since 2022, and current NIST guidance (SP 800-63B) counts as phishing-resistant only authenticators bound to the site's name or the secure channel, such as FIDO2 keys and smartcard client certificates.

> **Note:** origin binding protects the login, not what happens after it. Malware that steals session cookies from the browser (an "infostealer") bypasses every factor, which is why stolen cookies are now traded like stolen passwords.

Banks layer defences: a known device, a password, a second factor, risk scoring of each transaction, and extra signing for risky steps such as adding a payee. Usability limits them: signing only the last four digits of the account number is a compromise, and crooks also attack the fallback, for example by spoofing caller ID so customers phone a number that relays them to the real call centre.

## Reflection attacks

New problems appear when two principals must authenticate *each other*. Suppose an air force fits its gunners' IFF challenge unit into every fighter as well. An enemy bomber challenged by a fighter can simply bounce the challenge to the fighter's wingman:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 286" role="img" aria-label="Fighter F challenges an enemy bomber B with N. The bomber sends the same N to F&#x27;s wingman F prime, which answers with N encrypted under the shared key K. The bomber returns that answer to F, which accepts it as friendly.">
    <defs><marker id="refl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M126.667 46V282" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M380 46V282" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M633.333 46V282" stroke-dasharray="2 6" opacity="0.6" />
    <path class="edge" d="M130.667 80H376" marker-end="url(#refl-head)" />
    <path class="edge" d="M384 124H629.333" stroke-dasharray="7 5" marker-end="url(#refl-head)" />
    <path class="edge" d="M629.333 168H384" marker-end="url(#refl-head)" />
    <path class="edge" d="M376 212H130.667" stroke-dasharray="7 5" marker-end="url(#refl-head)" />
    <text class="edge-label" x="253.333" y="71">1. N</text>
    <text class="edge-label" x="506.667" y="115">2. N  (reflected)</text>
    <text class="edge-label" x="506.667" y="159">3. {N}<tspan baseline-shift="sub" font-size="10">K</tspan></text>
    <text class="edge-label" x="253.333" y="203">4. {N}<tspan baseline-shift="sub" font-size="10">K</tspan></text>
    <g class="node node--proc"><rect x="72.1667" y="6" width="109" height="40" rx="8" /><text x="126.667" y="26">fighter F</text></g>
    <g class="node node--call"><rect x="303" y="6" width="154" height="40" rx="8" /><text x="380" y="26">enemy bomber B</text></g>
    <g class="node node--proc"><rect x="574.333" y="6" width="118" height="40" rx="8" /><text x="633.333" y="26">wingman F′</text></g>
    <g class="node node--call"><rect x="50.6667" y="236" width="152" height="32" rx="8" /><text x="126.667" y="252">looks friendly</text></g>
  </svg>
  <figcaption>Reflection: the bomber uses one friendly aircraft as an oracle to answer another</figcaption>
</figure>

The fix is to bind the answer to who is answering: a friendly bomber must reply B → F : {B, N}K, so a reflected {F′, N}K from the wingman is detected. Also check that you are not being handed your *own* challenge back: you must recognize your own messages.

It is worth spelling out what a correct response really proves. If you get {N}K back 20 ms after sending N, then, since light travels about 6,000 km in that time, someone holding K is within about 3,000 km. Nothing more, unless you add assumptions:

| You also assume | You may conclude |
|---|---|
| nothing | someone with K is within about 3,000 km |
| the answer did not come from your own equipment | someone *else* with K is within about 3,000 km |
| every copy of K sits in trusted equipment, and the reply is {B, N}K | the aircraft with callsign B is within about 3,000 km |

Careful reasoning about trust assumptions is the heart of protocol design. Reflection is not just wartime history: Windows NTLM authentication could be reflected back to the machine that sent it until Microsoft patched that in 2008, and relaying NTLM to *other* servers is still a staple of attacks on Windows networks. Microsoft announced in 2024 that NTLM is deprecated.

IFF had another flaw its designers did not foresee: answering reveals you. An IFF reply is far louder than a radar echo, and in January 1944 decrypted Enigma traffic showed the Germans were tracking Allied bombers at twice radar range by interrogating their IFF. Modern IFF (NATO Mode XII) authenticates the *challenge* too, with a fresh encrypted challenge for each interrogation, and uses directional antennas and time of flight to make relays hard. The lesson: a protocol that guards against one risk (your own side shooting you) but raises a likelier one (the enemy finding you) may be a net loss. The same holds for any device that answers every probe and can be tracked by it.

> **Key idea:** a relay or reflection needs no key, only an honest principal who answers anything. Bind every response to who is answering, who is asking and, where it matters, where they are: names, origins (FIDO2) and distance bounding.
