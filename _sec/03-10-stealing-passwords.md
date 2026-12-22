---
title: "Stealing passwords"
order: 10
level: psychology
summary: "Attacks on password entry and storage, how to store passwords properly with salt and a slow hash, and the hard limits of guessing maths."
topics: ["trusted path", "salted hashing", "credential stuffing", "Argon2id"]
takeaways:
  - "Attackers hit passwords where they are typed, stored and checked: fake login screens, skimmers, timing leaks and retry counters."
  - "Compare in constant time and update the retry counter before checking the guess."
  - "Store only a salted, slow, memory-hard hash such as Argon2id, never a plain fast hash like MD5 or SHA-256."
  - "Credential stuffing works because of reuse; password spraying needs global limits, not just per-account ones."
  - "Never log secrets: users type passwords into the username field, so failed-login logs fill with them."
---

## Attacks at the keypad

**Interface design.** Some cash machines put the keypad vertically at head height, so a thief standing behind can read the PIN of a shorter customer, then pick her bag. Many people don't shield their PIN because it looks distrustful in a queue; UK banks found about one in five never do, and then used that to blame customers filmed by overhead cameras instead of fixing the terminals.

**Trusted path.** Can you be sure you are typing into the real system? The oldest trick is a **fake login screen** left running on a shared terminal: it saves your password, says "wrong password" and hands over to the real login, so you blame your typing. Windows answered with a **secure attention sequence**: Ctrl-Alt-Del always reached the real login prompt, though recent Windows no longer requires it by default. ATM **skimmers** are the hardware version: a card reader on the slot and a tiny camera for the PIN. Chip cards made copying much harder. If the terminal itself may be hostile, a password alone can't save you. A phishing page is today's fake terminal, and binding the login to the real site's address is today's trusted path (see [passkeys]({{ site.baseurl }}{% link _sec/03-11-managers-and-passkeys.md %})).

**Defeating retry counters.** A bike combination lock falls if you solve the loosest ring first. Computers make the same mistake:

- The TENEX operating system compared passwords one character at a time and stopped at the first wrong one. By timing the rejection, an attacker found each character in turn: about A×N/2 guesses instead of A<sup>N</sup>/2 for N characters from an alphabet of A.
- A car key fob receiver lit an error light as soon as a wrong byte arrived.
- Some smartcards drew a measurable burst of current when they wrote a wrong-PIN count to memory, so an attacker could reset the card before the write finished and guess forever.
- In 2016 a researcher copied an iPhone's flash memory and restored it after each few PIN attempts, getting all 10,000 PINs instead of ten.

The fixes: compare in **constant time**, update the counter **before** checking the guess, and keep counters in tamper-resistant hardware.

## Attacks on storage

Stored passwords leak in silly ways. In the 1960s, an editor bug on MIT's CTSS swapped two temporary files and showed everyone the password file as the message of the day. A UK bank once issued every customer the same PIN, and nobody noticed for thousands of cards because staff never saw PINs. In 2019 a building-access company left a database open online with plaintext passwords and fingerprints, and Facebook admitted that hundreds of millions of passwords had sat in plaintext in internal logs.

Logs are a classic leak: users type their password into the user name field, so failed-login logs fill with passwords. Never log secrets, and protect logs like the data they describe.

## Storing passwords properly

The idea, from Roger Needham and Mike Guy in the 1960s, is to store only a **one-way** function of the password. Doing it right takes three things:

1. a random **salt** per password, so equal passwords get different hashes and precomputed tables are useless;
2. a deliberately **slow** function (key stretching), ideally also **memory-hard**, so each guess costs the attacker real time and memory, even on GPUs;
3. storing the salt and the cost settings next to the hash, so you can raise the cost later.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 274" role="img" aria-label="At registration, the password and a new random salt go through a slow hash, and the salt, settings and hash are stored. At login, the typed password and the stored salt go through the same slow hash, and the result is compared with the stored hash.">
    <defs><marker id="storage-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <text class="band-label" x="1" y="10">Register</text>
    <text class="band-label" x="1" y="150">Log in</text>
    <path class="edge" d="M171 44L248 66" marker-end="url(#storage-head)" />
    <path class="edge" d="M171 104L248 82" marker-end="url(#storage-head)" />
    <path class="edge" d="M420 74H498" marker-end="url(#storage-head)" />
    <path class="edge" d="M171 184L248 206" marker-end="url(#storage-head)" />
    <path class="edge" d="M171 244L248 222" marker-end="url(#storage-head)" />
    <path class="edge" d="M420 214H498" marker-end="url(#storage-head)" />
    <path class="edge" d="M629 94V192" marker-end="url(#storage-head)" />
    <text class="edge-label" x="694" y="147">stored hash</text>
    <g class="node node--proc"><rect x="1" y="24" width="170" height="40" rx="8" /><text x="86" y="44">password</text></g>
    <g class="node node--muted"><rect x="1" y="84" width="170" height="40" rx="8" /><text x="86" y="104">new random salt</text></g>
    <g class="node node--call"><rect x="250" y="54" width="170" height="40" rx="8" /><text x="335" y="74">slow hash</text></g>
    <g class="node node--ok"><rect x="500" y="54" width="258" height="40" rx="8" /><text x="629" y="74">store salt + hash</text></g>
    <g class="node node--proc"><rect x="1" y="164" width="170" height="40" rx="8" /><text x="86" y="184">typed password</text></g>
    <g class="node node--muted"><rect x="1" y="224" width="170" height="40" rx="8" /><text x="86" y="244">stored salt</text></g>
    <g class="node node--call"><rect x="250" y="194" width="170" height="40" rx="8" /><text x="335" y="214">same slow hash</text></g>
    <g class="node node--ok"><rect x="500" y="194" width="258" height="40" rx="8" /><text x="629" y="214">equal? then log in</text></g>
  </svg>
  <figcaption>Key stretching: the server never stores the password, only a salted, slow hash of it</figcaption>
</figure>

A stored hash carries everything needed to check it again:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>$argon2id</code><small>algorithm</small></span>
    <span class="part part--plain"><code>$v=19</code><small>version</small></span>
    <span class="part part--2"><code>$m=19456,t=2,p=1</code><small>cost: memory KiB, passes, threads</small></span>
    <span class="part part--3"><code>$c2FsdHNhbHQ</code><small>salt</small></span>
    <span class="part part--4"><code>$Xl0vMe…</code><small>hash</small></span>
  </div>
  <figcaption>An Argon2id hash string: raise the cost settings over time and rehash at the next login</figcaption>
</figure>

| Function | Notes | Typical setting (OWASP, at the time of writing) |
|---|---|---|
| **Argon2id** | memory-hard, won the 2015 Password Hashing Competition; first choice | 19 MiB memory, 2 passes, 1 thread, or more |
| **scrypt** | memory-hard, older | N = 2<sup>17</sup>, r = 8, p = 1 |
| **bcrypt** | not memory-hard, widely supported; only uses the first 72 bytes | cost 10 or more |
| **PBKDF2** | not memory-hard; use where FIPS approval is required | 600,000 iterations with HMAC-SHA-256 |

Never use a plain fast hash (MD5, SHA-1, SHA-256 once): GPUs test billions of those per second. Some services add a **pepper**, a secret key kept outside the database (for example in a hardware security module), so a stolen database alone isn't enough to start guessing.

On Linux, `/etc/passwd` was once readable by every user and held the hashes, so anyone could run Crack against everyone. Hashes now live in `/etc/shadow`, readable only by root. The book mentions salted SHA-512 with 5,000 rounds; current Debian, Ubuntu and Fedora use **yescrypt**, a memory-hard function (see [User accounts]({{ site.baseurl }}{% link _modules/07-03-user-accounts.md %})).

## Cracking and stuffing

The same tools that recover a forgotten password on an encrypted document serve a crook who got root or stole a database. Once passwords are cracked, or found in plaintext, attackers try them on other sites: **credential stuffing**. It works because of reuse, and it is the main way accounts are taken over at scale.

Defences against stuffing and cracking:

- check new and existing passwords against breach corpora. Have I Been Pwned's Pwned Passwords lets you check without revealing the password: you send only the first 5 hex characters of its SHA-1 hash and compare the returned list locally (**k-anonymity**);
- second factors, so a correct password alone isn't enough;
- bot detection and per-source limits on login endpoints;
- **deception**: honeypot systems and accounts that raise an alarm when anyone logs in, and decoy hashes ("honeywords") stored next to the real one, which reveal a cracked database the moment one is tried.

## Checking passwords over the network

- **Kerberos** sends you a key encrypted under your password, which lets an eavesdropper guess weak passwords offline (covered in a later section).
- **TLS** protects the password on the way to a web server, but not once the server is hacked.
- **SAE**, used in WPA3 Wi-Fi since 2018, is a password-authenticated key exchange: it sets up a secure session even with a guessable password, and stops offline guessing from a recording. Researchers found side-channel flaws in early implementations ("Dragonblood", 2019), which were patched. Protocols such as **OPAQUE** go further and never show the password to the server at all.
- **OAuth** lets one site vouch for you to another. Attackers abuse it with **consent phishing**: a malicious app with a plausible name ("Outlook Security Defender") asks you, on the genuine Microsoft page, for access to your mail. Since 2020 the similar **device-code phishing**, which tricks you into entering a code that signs in the attacker's device, has been used by state actors.

## Attacks at a glance

| Attack | What it needs | Defence |
|---|---|---|
| shoulder surfing, hidden camera | a view of the keypad | keypads designed to shield; not blaming users |
| fake login screen, phishing page | the user typing into the attacker's interface | trusted path; login bound to the site (passkeys) |
| skimmer | physical access to the terminal | chip cards, tamper checks |
| timing attack | measurable response time per guess | constant-time comparison |
| retry counter defeat | lab access to the device, power or memory | count before checking; counters in secure hardware |
| plaintext storage, open database | access to a file or a misconfigured server | salted slow hashes; never store plaintext |
| passwords in logs | read access to logs | never log secrets; protect logs |
| offline cracking | a stolen hash file, GPUs | Argon2id or similar; long passwords; pepper |
| credential stuffing | leaked username and password lists, bots | breached-password checks, MFA, bot detection |
| password spraying | many accounts, one common password each | blocklists, global rate limits, monitoring |
| Kerberoasting | any domain account | long random service passwords, managed service accounts |
| consent and device-code phishing | a user who approves the attacker's app or device | admin approval of apps, blocking device-code sign-in where unused |
| real-time phishing relay | a proxy site between user and service | phishing-resistant MFA |

## Absolute limits

If the crypto and the operating system hold, guessing success depends on **entropy** (for assigned passwords) or **psychology** (for chosen ones). A US defense guideline gives the chance that a password is guessed during its lifetime as:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--4"><code>P</code><small>chance of a guess</small></span>
    <span class="part part--plain"><code> = </code><small>&nbsp;</small></span>
    <span class="part part--1"><code>L</code><small>lifetime</small></span>
    <span class="part part--plain"><code>×</code><small>&nbsp;</small></span>
    <span class="part part--2"><code>R</code><small>guess rate</small></span>
    <span class="part part--plain"><code> / </code><small>&nbsp;</small></span>
    <span class="part part--3"><code>S</code><small>password space</small></span>
  </div>
  <figcaption>Longer life or faster guessing raise the risk; a bigger space lowers it</figcaption>
</figure>

Two worked examples:

- Old Unix allowed 8 characters from about 96 printable ones: 96<sup>8</sup>, about 2<sup>52</sup> passwords.
- A pronounceable template such as consonant-vowel-consonant-digit twice (`fur5xeb8`), not case-sensitive, gives only about 2<sup>29</sup>. At 100 guesses a second, spread across many accounts to stay under per-account alarms, an attacker covers the space in about two months.

The formula hides the attacker's real **goal**. With a million users and a million possible passwords, an alarm after three wrong guesses per account does nothing against someone who tries one password on each account: that is **password spraying**. Limits must be global as well as per account, failures should be analysed for botnet patterns, and you must decide in advance what you will do when you see an attack. Shutting the system down is a denial of service you inflict on yourself. On a big website, where users choose weak passwords, 100 guesses a second may mean about one compromised account per second; if blocking sources doesn't stop it, the next tool is the [CAPTCHA]({{ site.baseurl }}{% link _sec/03-12-humans-or-bots.md %}).

> **Key idea:** attackers go after passwords where they are typed, where they are stored and where they are checked. Store only salted, slow, memory-hard hashes, compare in constant time, rate-limit across all accounts, and assume reused passwords from other breaches will be tried on yours.
