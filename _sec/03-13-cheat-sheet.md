---
title: "Cheat sheet"
order: 13
level: psychology
summary: "Section 3 on one page: human error, biases, scams, phishing, passwords, passkeys and CAPTCHAs."
topics: ["cheat sheet"]
---

## People on one page

<div class="cheat">
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-01-hacking-people.md %}">Hacking people</a></h3>
    <dl>
      <dt>Why people</dt><dd>cheaper to fool than machines</dd>
      <dt>Online fakes</dt><dd>cost almost nothing to make</dd>
      <dt>Design rule</dt><dd>the easiest path should be the safest</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-02-human-error.md %}">Human error</a></h3>
    <dl>
      <dt>Slip</dt><dd>right plan, wrong action</dd>
      <dt>Wrong rule</dt><dd>a habit applied where it doesn't fit</dd>
      <dt>Misconception</dt><dd>a wrong model of the system</dd>
      <dt>Habituation</dt><dd>frequent warnings get clicked through</dd>
      <dt>Diversity</dt><dd>design for users unlike you</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-03-social-minds.md %}">Social minds</a></h3>
    <dl>
      <dt>Authority</dt><dd>people obey orders, even bad ones</dd>
      <dt>Conformity</dt><dd>people follow the crowd</dd>
      <dt>Bystander effect</dt><dd>everyone waits; name an owner</dd>
      <dt>Fraud triangle</dt><dd>pressure, opportunity, rationalisation</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-04-mental-shortcuts.md %}">Mental shortcuts</a></h3>
    <dl>
      <dt>Prospect theory</dt><dd>losses hurt more than gains please</dd>
      <dt>Present bias</dt><dd>why patches wait</dd>
      <dt>Defaults</dt><dd>most people keep them: make them safe</dd>
      <dt>Emotion</dt><dd>beats numbers in judging risk</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-05-con-tricks.md %}">Con tricks</a></h3>
    <dl>
      <dt>Levers</dt><dd>authority, the herd, kindness, greed, urgency</dd>
      <dt>Sludge</dt><dd>dark patterns that nudge against you</dd>
      <dt>Social engineering</dt><dd>pretexts, often aimed at help desks</dd>
      <dt>Defence</dt><dd>call back on a number you already have</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-06-phishing.md %}">Phishing & opsec</a></h3>
    <dl>
      <dt>Volume vs targeted</dt><dd>AI makes mass phishing look targeted</dd>
      <dt>Adversary in the middle</dt><dd>relays one-time codes, steals the session</dd>
      <dt>MFA fatigue</dt><dd>push bombing; number matching helps</dd>
      <dt>Real defence</dt><dd>phishing-resistant login: FIDO2, passkeys</dd>
      <dt>Opsec</dt><dd>rules people actually follow</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-07-passwords-and-recovery.md %}">Passwords & recovery</a></h3>
    <dl>
      <dt>The system</dt><dd>login, recovery, checking, sync, SSO</dd>
      <dt>Weakest door</dt><dd>usually account recovery</dd>
      <dt>Security questions</dt><dd>guessable; NIST now forbids them</dd>
      <dt>Second factors</dt><dd>SMS and codes still phishable</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-08-password-advice.md %}">Password advice</a></h3>
    <dl>
      <dt>Length</dt><dd>15+ characters as the only factor (NIST 800-63B-4)</dd>
      <dt>No composition rules</dt><dd>they make passwords predictable</dd>
      <dt>No forced changes</dt><dd>only after a compromise</dd>
      <dt>Blocklist</dt><dd>reject breached and common passwords</dd>
      <dt>Managers</dt><dd>allow paste and autofill</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-09-guessing-and-lockout.md %}">Guessing & lockout</a></h3>
    <dl>
      <dt>Online guessing</dt><dd>throttled by the server</dd>
      <dt>Offline guessing</dt><dd>unlimited once hashes leak</dd>
      <dt>Throttle</dt><dd>better than lockout, which enables denial of service</dd>
      <dt>Machine secrets</dt><dd>vaults, short-lived credentials, scanning</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-10-stealing-passwords.md %}">Stealing passwords</a></h3>
    <dl>
      <dt>Storage</dt><dd>salt + slow, memory-hard hash</dd>
      <dt>Hashes</dt><dd>Argon2id, scrypt, bcrypt, PBKDF2</dd>
      <dt>Credential stuffing</dt><dd>reused passwords from other breaches</dd>
      <dt>Password spraying</dt><dd>one common password, many accounts</dd>
      <dt>Compare</dt><dd>in constant time</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-11-managers-and-passkeys.md %}">Managers & passkeys</a></h3>
    <dl>
      <dt>Password manager</dt><dd>random, unique, fills only the right site</dd>
      <dt>Passkey</dt><dd>key pair; the server keeps only the public key</dd>
      <dt>Origin binding</dt><dd>why passkeys defeat phishing</dd>
      <dt>Synced vs device-bound</dt><dd>NIST AAL2 vs AAL3</dd>
      <dt>Weak point</dt><dd>fallbacks and account recovery</dd>
    </dl>
  </section>
  <section>
    <h3><a href="{{ site.baseurl }}{% link _sec/03-12-humans-or-bots.md %}">CAPTCHAs</a></h3>
    <dl>
      <dt>Idea</dt><dd>tasks easy for people, hard for machines</dd>
      <dt>Broken by</dt><dd>machine learning and CAPTCHA farms</dd>
      <dt>Today</dt><dd>invisible risk scoring, e.g. reCAPTCHA v3, Turnstile</dd>
      <dt>Cost</dt><dd>privacy and accessibility</dd>
    </dl>
  </section>
</div>
