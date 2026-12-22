---
title: "Passwords & recovery"
order: 7
level: psychology
summary: "Why passwords fit human memory so badly, the parts of a password system, and why account recovery is the weakest door."
topics: ["passwords", "account recovery", "SIM swap", "MFA"]
takeaways:
  - "Passwords fit human memory badly, and most passwords you are asked to set protect someone else."
  - "Recovery is usually the weakest part of authentication: security questions, email links and SMS codes all have a way around."
  - "Notifying users through a separate channel about account changes is a cheap, strong control."
  - "SIM swap, real-time phishing, MFA fatigue and help-desk resets each beat a factor; only site-bound keys stop live phishing."
  - "Give every factor its own recovery plan, such as a second registered key."
---

## A bad fit for human memory

Passwords are where usability, psychology and security collide, and they have been a top practical problem since the 1970s. The usability researcher Angela Sasse points out that it is hard to design a worse mechanism, given what we know about memory:

| Human memory | What passwords demand |
|---|---|
| forgets things used rarely | logins you need twice a year |
| mixes up things that change often | forced periodic changes |
| cannot forget on purpose | old passwords linger and get reused |
| recalls worse than it recognises | you must recall, with no cue |
| struggles with meaningless strings | random strings are the strongest |

Most passwords you are asked to set protect someone else. Many sites force registration because a big user base and your email address are worth money to them, not because your account needs protecting. The book argues that for such throwaway accounts, random junk saved by the browser, or simply leaving, is the rational answer.

## The parts of a password system

A big online service runs far more than a login form:

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">What you see</span><span class="stack-mode">front end</span></div>
    <ul><li>Logon page and strength checks</li><li>Recovery: email, SMS, questions</li><li>New-device and odd-login alerts</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">What runs behind it</span><span class="stack-mode">back end</span></div>
    <ul><li>Password checking protocol</li><li>Sync across your devices</li><li>Intrusion detection</li><li>Single sign-on for other sites</li></ul>
  </div>
  <figcaption>Most of a password system is invisible to the user</figcaption>
</figure>

This is costly to build well, and recovery alone can need a call centre. Some of it also works only at scale: a giant provider can see that your password was just used on another continent while your phone is at home, and that a breach elsewhere has started a wave of guesses. A small site sees neither. That is a good reason to outsource identity to a big provider, and why syncing passwords is best left to device vendors.

## Recovery is the hard part

Since people moved to smartphones and services grew to billions of accounts, **recovery** has often been the weakest part of authentication. Staff can go to an administrator who knows them; customers are strangers, and a big firm must recover tens of thousands of accounts a day without a human.

| Recovery method | Its weakness |
|---|---|
| security questions | answers are guessable or public; Google found many answers were guessable in a few tries, many were already public, and about 40% of users forgot their own |
| email link | whoever controls your mailbox controls every account that recovers through it |
| SMS code | SIM swap, phone network (SS7) interception, real-time phishing |
| app or security key | lose the device without a backup and you are locked out |
| a human at the help desk | social engineering |

Two cases show the pattern. In 2008 a student took over a US vice-presidential candidate's webmail through the recovery questions: her birth date and first school were public. Crooks also opened online accounts for US pensioners who had only ever used paper mail and redirected their payments; what stopped it was writing to the beneficiary by post about every account change. Notifying through a **separate channel** is a cheap, strong control.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 260" role="img" aria-label="Five doors lead into an account: guessing or phishing gets the password, a breached email gets the recovery email, a SIM swap gets the SMS code, public facts answer the security question, and smooth talk works on the help desk.">
    <defs><marker id="recovery-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M181 30H268" marker-end="url(#recovery-head)" />
    <path class="edge" d="M181 80H268" marker-end="url(#recovery-head)" />
    <path class="edge" d="M181 130H268" marker-end="url(#recovery-head)" />
    <path class="edge" d="M181 180H268" marker-end="url(#recovery-head)" />
    <path class="edge" d="M181 230H268" marker-end="url(#recovery-head)" />
    <path class="edge" d="M470 30L558 108" marker-end="url(#recovery-head)" />
    <path class="edge" d="M470 80L558 119" marker-end="url(#recovery-head)" />
    <path class="edge" d="M470 130H558" marker-end="url(#recovery-head)" />
    <path class="edge" d="M470 180L558 141" marker-end="url(#recovery-head)" />
    <path class="edge" d="M470 230L558 152" marker-end="url(#recovery-head)" />
    <g class="node node--call"><rect x="1" y="10" width="180" height="40" rx="8" /><text x="91" y="30">guess, phish</text></g>
    <g class="node node--call"><rect x="1" y="60" width="180" height="40" rx="8" /><text x="91" y="80">breached email</text></g>
    <g class="node node--call"><rect x="1" y="110" width="180" height="40" rx="8" /><text x="91" y="130">SIM swap</text></g>
    <g class="node node--call"><rect x="1" y="160" width="180" height="40" rx="8" /><text x="91" y="180">public facts</text></g>
    <g class="node node--call"><rect x="1" y="210" width="180" height="40" rx="8" /><text x="91" y="230">smooth talk</text></g>
    <g class="node node--muted"><rect x="270" y="10" width="200" height="40" rx="8" /><text x="370" y="30">password</text></g>
    <g class="node node--muted"><rect x="270" y="60" width="200" height="40" rx="8" /><text x="370" y="80">recovery email</text></g>
    <g class="node node--muted"><rect x="270" y="110" width="200" height="40" rx="8" /><text x="370" y="130">SMS code</text></g>
    <g class="node node--muted"><rect x="270" y="160" width="200" height="40" rx="8" /><text x="370" y="180">security question</text></g>
    <g class="node node--muted"><rect x="270" y="210" width="200" height="40" rx="8" /><text x="370" y="230">help desk</text></g>
    <g class="node node--proc"><rect x="560" y="90" width="198" height="80" rx="8" /><text x="659" y="130">your account</text></g>
  </svg>
  <figcaption>An account is only as strong as its weakest door, and recovery adds several</figcaption>
</figure>

> **Note:** current NIST guidance (SP 800-63B-4, 2025) forbids security questions and password hints for exactly these reasons.

## Second factors, and how they fail

For accounts that matter, such as email and banking, the usual answer is a **second factor**. Google measured in 2019 that an SMS code stopped all automated bot guessing, 96% of bulk phishing and 76% of targeted attacks; a prompt in an app did better (99% and 90%). But each kind of factor has a way around it:

| Attack | How it works | What resists it |
|---|---|---|
| **SIM swap** | the attacker talks the phone company into moving your number to their SIM, then receives your codes. It spread from South Africa (2007) and Nigeria to the US, first against valuable social media handles and crypto accounts | app or hardware factors instead of SMS; carriers that lock number transfers |
| **SS7 interception** | abusing the phone network's signalling to redirect texts | not using SMS |
| **real-time phishing** | a fake site relays your password and code to the real one as you type. Hired phishing gangs beat SMS codes this way in a 2018 study; today's ready-made "adversary-in-the-middle" kits also capture app codes and session cookies | phishing-resistant factors bound to the site: FIDO2 keys and passkeys |
| **MFA fatigue** | flooding a victim with push prompts until they tap "approve" (used in the 2022 Uber breach) | number matching, rate limits on prompts |
| **help-desk reset** | calling support as the victim to reset the factor; a group known as Scattered Spider used this against large firms in 2023 | strict identity checks for resets, call-backs |

Since 2020 these attacks have become routine, which is why the industry is moving to [passkeys]({{ site.baseurl }}{% link _sec/03-11-managers-and-passkeys.md %}). Every factor also needs a recovery plan of its own: if you protect your mail with a security key, register a second one and keep it somewhere safe. Alerts about new-device logins, even successful ones, give you a chance to notice malware or a takeover.

> **Note:** a system is only as strong as its weakest fallback: an email loop through a provider you don't control, a phone code open to SIM swap or malware, or a person who can be talked round.

## What can go wrong with password choice

Password guessing is an industry. Botnets try weak passwords and recovery answers on millions of accounts to send spam and recruit more machines, and each new kind of service becomes a target: one thief took about $50 million from Ethereum wallets protected by weak secrets, while far more cryptocurrency is lost because owners forgot their passwords. There are three questions to ask, from easiest to hardest:

1. Will users **type** the password correctly, often enough?
2. Will they **remember** it, or write it down, or pick something easy to guess?
3. Will they **disclose** it, by accident, on purpose, or because they were tricked?

The next module, [Password advice]({{ site.baseurl }}{% link _sec/03-08-password-advice.md %}), takes the first two; deception was covered earlier in this section.

> **Key idea:** a password system is login, recovery, checking, sync, monitoring and single sign-on together, and attackers go for the weakest of them, which is usually recovery. Second factors help, but only phishing-resistant ones stop real-time phishing.
