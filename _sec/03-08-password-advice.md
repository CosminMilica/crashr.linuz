---
title: "Password advice"
order: 8
level: psychology
summary: "Typing and remembering passwords, how people really choose them, which advice failed, and what current NIST guidance says works."
topics: ["passphrases", "password expiry", "blocklists", "NIST 800-63B"]
takeaways:
  - "Forced complexity rules and periodic changes backfired: password became password1 and julia03 became julia04."
  - "Mnemonic passwords are as memorable as naive ones and as strong as random ones, but about a third of people do not comply."
  - "Blocklist the most common and breached passwords instead of demanding character mixes."
  - "Warning users with rules like check the padlock or the English fails because phishers adapt; design for safe use instead."
  - "NIST now says length over complexity, no forced changes, a blocklist, allow password managers, no hints or security questions."
---

## Typing it right

Long, complex secrets get mistyped. When the task is urgent that becomes a safety problem, and for software activation codes it becomes support calls. Phones made rules like "one upper-case letter, one digit, one symbol" painful to type, which pushed people toward longer but simpler **passphrases**.

Two designs show what helps:

- **Prepayment electricity meters** (the STS standard) give the customer a 20-digit token on a receipt to key into the meter. Designers feared illiteracy would be a problem; it wasn't, since everyone could use a phone keypad. Typing errors were, and printing the digits in groups of four on two rows fixed most of them.
- **Nuclear firing codes** are only 12 digits, because tests showed that was the most that stressed operators could pass reliably over poor channels.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>4821</code><small>group 1</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--2"><code>0937</code><small>group 2</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>5512</code><small>group 3</small></span>
    <span class="part part--plain"><code> / </code><small>next row</small></span>
    <span class="part part--4"><code>8806</code><small>group 4</small></span>
    <span class="part part--plain"><code> </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>2394</code><small>group 5</small></span>
  </div>
  <figcaption>A 20-digit meter token printed in chunks of four is far easier to key in without errors</figcaption>
</figure>

## Remembering it

Standard advice has been summed up as "choose a password you can't remember, and don't write it down". When people must memorise secrets, they pick guessable ones, write them down, or both.

### Naive choice

People choose names of partners and pets, single letters, or nothing at all. Old Unix password files showed famous computer pioneers using their middle names and spouses' names. In 1984, Grampp and Morris tried the 20 most common women's names each followed by one digit, and found at least one in use on every one of several dozen machines. Requiring a digit mostly turned `password` into `password1`. Daniel Klein guessed about a quarter of 25,000 real passwords in 1990, and Alec Muffett's **Crack** (1991) automated the trick: dictionaries plus **mangling rules** (append digits, reverse, swap letters for symbols). In 2012 Joe Bonneau measured the choices of about 70 million Yahoo users and worked out good metrics for guessability, which shaped today's strength meters.

Today's crackers, such as hashcat and John the Ripper, work the same way at much larger scale, starting from billions of real passwords leaked in breaches (the 2009 RockYou leak of about 32 million plaintext passwords is still a standard word list).

### Does training work?

The book's author and colleagues ran a controlled trial with about 300 first-year students in three groups:

| Group | Advice given | Guessable by Crack | Hard to remember? |
|---|---|---|---|
| control | at least six characters, one non-letter | about 30% | no |
| mnemonic | make a sentence, take letters from it | about 10% | no |
| random | eight random characters from a table, memorise then destroy the note | about 10% | yes, clearly harder |

Reset rates were the same for all three. So **mnemonic passwords** are as memorable as naive ones and as strong as random ones, for people who follow instructions. About a third don't, so the real problem is **compliance**. An army that issues random passwords gets its benefit from forcing compliance, not from the randomness.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code> M </code><small>My</small></span>
    <span class="part part--2"><code> c </code><small>cat</small></span>
    <span class="part part--3"><code> B </code><small>Bob</small></span>
    <span class="part part--4"><code> a </code><small>ate</small></span>
    <span class="part part--1"><code> 3 </code><small>three</small></span>
    <span class="part part--2"><code> f </code><small>fish</small></span>
    <span class="part part--3"><code> o </code><small>on</small></span>
    <span class="part part--4"><code> F </code><small>Friday</small></span>
    <span class="part part--plain"><code> ! </code><small>symbol</small></span>
  </div>
  <figcaption>A mnemonic password: one letter or digit per word of a sentence only you know</figcaption>
</figure>

Other findings on choice and training:

- **Public services** can't assign passwords: customers expect what competitors offer. Let them choose and reject the clearly bad ones with a **blocklist** of the most common passwords from breach dumps (the UK's GCHQ suggested the top 100,000).
- **Rule strictness tracks market power, not value at risk.** Monopolies impose annoying rules; sites with competitors stay usable and lean on back-end intrusion detection.
- **PINs:** about a quarter of cardholders pick guessable ones such as birth dates and reuse them across cards. A thief with a stolen wallet who tries the most common PINs on every card succeeds about one time in eleven; blocking choices like `1234` cuts that to about one in eighteen.
- **Writing passwords down** can be fine if you protect the note like the data behind it: a sealed envelope in a safe for top-secret systems, or the card on the back of your home Wi-Fi router.

## Design errors

- **Mother's maiden name** and similar facts are public or leaked, and shared between companies, so lying to each one just confuses everyone, you included. Assume an attacker can get your address, birth date, first school and ID numbers.
- **Contextual questions** ("value of your last cheque?") fail in odd ways: the accountant holding your chequebook for the audit means you can't talk to your bank, and anyone who steals your post can.
- **Too many passwords.** A 2007 study of half a million users found about 25 password accounts each, covered by about 6.5 passwords, each reused on about four sites. Assume your bank customer's password is also known to some shady site. Services such as Have I Been Pwned tell you which breaches leaked yours.
- **Forced periodic change** turns `julia03` into `julia04`. NIST recommended regular changes in 2003, auditors spread the rule everywhere, and research showed it backfired: with forced expiry, over 40% of new passwords could be guessed from the old ones. NIST reversed itself in 2017 (change only on compromise), the UK and Microsoft followed (Windows dropped expiry from its security baseline in 2019).
- **Passphrases** were popularised by xkcd's "correct horse battery staple". Real users pick common word pairs, so extra words add less strength than the maths promises. Picking words truly at random, for example with dice from the EFF's list of 7,776 words (about 12.9 bits per word), gives about 77 bits for six words.

> **Note:** card-industry rules lagged behind. PCI DSS v4 (fully in force since 2025) still asks for 90-day changes, but only where a password is the sole factor and the account isn't monitored for risk in real time.

## Operational failures

| Failure | Example | Fix |
|---|---|---|
| default passwords left in place | the Mirai botnets recruit IoT devices whose defaults can't even be changed | unique per-device passwords; the UK has banned universal defaults in consumer devices since 2024 |
| passwords in plain sight | in 1984 two hackers found a maintenance password shown on a test system's welcome screen, used it on the live Prestel service and read a royal mailbox; the case led to the UK Computer Misuse Act | no shared or displayed secrets |
| passwords nobody needs | registration walls for marketing | don't ask; expect `123456` or worse |
| bad storage | plaintext files, backdoored password libraries | see [Stealing passwords]({{ site.baseurl }}{% link _sec/03-10-stealing-passwords.md %}) |

## Banks that train customers to fail

The biggest operational issue is social engineering, and many firms make it worse. Customers are told never to click links in email, never to give security details to callers, and never to type a PIN anywhere but an ATM. Then the same banks send marketing emails full of links to odd domains with the wrong certificates, phone customers and ask for security details, and in one case emailed customers asking them to log in with card number and PIN "as part of a security upgrade". In 2005 one bank's own security team told a customer that a genuine email from the bank was a phish. If experts can't tell spam from phish, customers can't either.

## Why "blame and train" fails

Each time banks taught customers a rule without its reason, phishers adapted:

| Advice | Phishers' answer |
|---|---|
| check the English | hire fluent writers or copy real bank emails; today language models write fluent text in any language |
| look for the padlock | get real TLS certificates, which are now free; Chrome dropped the padlock icon in 2023 because users read it as "trustworthy" |
| we show the last 4 digits of your account | show the first 4, which are the same for every card of that bank |
| click images, not links | images that link to malware |
| hover to see where a link goes | hidden characters and very long URLs |

The arms race favours attackers, because the rules get so complex that they confuse more users. The safety and usability fields learned long ago that the fix is to **design for safe use**, not to train people around a bad design. Some of the advice also shifts blame: a customer who "didn't follow the rules" can be made to carry the loss.

## Warnings that work

Browsers now warn about known-bad sites, using shared blocklists and certificate checks. Warnings work better when they are **specific and concrete** ("this site will try to install software that steals your bank details") rather than vague ("may harm your computer"). Google's experiments found that simpler text and a prominent, attractive safe option help, while faces don't; together they raised compliance from about 35% to about 50%. To stop most people reaching a known-bad site you have to **block** it, in the browser or at the firewall.

## What actually helps today

NIST's current guidance, SP 800-63B-4 (final in 2025), turns this research into rules for passwords ("memorized secrets"):

| Rule | Detail |
|---|---|
| length over complexity | at least 15 characters when the password is the only factor, at least 8 when it is part of multi-factor login; should accept at least 64 |
| no composition rules | don't demand mixes of character types |
| no forced periodic changes | force a change only on evidence of compromise |
| check a blocklist | reject common, breached and context-specific passwords (service name, user name) |
| allow tools | allow password managers and autofill, and let people paste |
| no hints, no security questions | both leak or get guessed |
| any characters | accept spaces and Unicode |
| limit guessing | rate-limit failed attempts (see [Guessing and lockout]({{ site.baseurl }}{% link _sec/03-09-guessing-and-lockout.md %})) |

The UK's NCSC gives similar advice for people: three random words, a password manager, and a second factor on email first.

> **Key idea:** people pick predictable passwords, and rules about character mixes and regular changes made that worse. What works is length, blocking known-bad choices, allowing password managers, and designing systems so users don't need to be trained around them.
