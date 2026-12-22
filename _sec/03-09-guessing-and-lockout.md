---
title: "Guessing and lockout"
order: 9
level: psychology
summary: "Online versus offline guessing, what the attacker is really after, lockout versus throttling, and the passwords machines use."
topics: ["online guessing", "offline guessing", "throttling", "secrets management"]
takeaways:
  - "A system that limits guesses perfectly becomes unlimited the day its hashes leak, whatever the online label says."
  - "Design limits around the attacker goal: one account, any account, or locking real users out."
  - "Throttling beats lockout for most sites, since lockout lets anyone lock you out on purpose."
  - "Penalise common passwords harder, and do not punish a client repeating the same wrong password."
  - "Machine passwords are often worse than human ones; use secrets managers, short-lived credentials and secret scanning."
---

## Online and offline guessing

The key system question is whether the number of guesses is limited. Engineers call a system **online** if it limits guessing (an ATM keeps your card after three wrong PINs) and **offline** if it doesn't (originally: anyone could copy the password file and guess at leisure). The labels mislead:

- Some offline systems limit guesses: a bank card's chip counts wrong PINs itself.
- Some online systems don't. With Kerberos, an eavesdropper sees data encrypted under a key derived from your password, and can test guesses against it on their own machine. Attacks that request such tickets on purpose ("Kerberoasting") are now a standard step in breaking into Windows domains.
- The most common trap: a system that limits guesses perfectly until it is hacked and its password hashes leak. From then on, guessing is unlimited.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 200" role="img" aria-label="An attacker guessing through the login server is throttled to a few guesses. The same attacker with a stolen hash file can guess without limit on their own hardware.">
    <defs><marker id="guessing-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 92L238 46" marker-end="url(#guessing-head)" />
    <path class="edge" d="M131 108L238 154" marker-end="url(#guessing-head)" />
    <path class="edge" d="M440 40H538" marker-end="url(#guessing-head)" />
    <path class="edge" d="M440 160H538" marker-end="url(#guessing-head)" />
    <text class="edge-label" x="160" y="52">online</text>
    <text class="edge-label" x="160" y="158">offline</text>
    <text class="edge-label" x="489" y="30">throttled</text>
    <text class="edge-label" x="489" y="150">own GPUs</text>
    <g class="node node--call"><rect x="1" y="80" width="130" height="40" rx="8" /><text x="66" y="100">attacker</text></g>
    <g class="node node--proc"><rect x="240" y="20" width="200" height="40" rx="8" /><text x="340" y="40">login server</text></g>
    <g class="node node--call"><rect x="240" y="140" width="200" height="40" rx="8" /><text x="340" y="160">stolen hash file</text></g>
    <g class="node node--ok"><rect x="540" y="20" width="218" height="40" rx="8" /><text x="649" y="40">limited guessing</text></g>
    <g class="node node--call"><rect x="540" y="140" width="218" height="40" rx="8" /><text x="649" y="160">unlimited guessing</text></g>
  </svg>
  <figcaption>A leak turns an online system into an offline one: plan for it with slow hashes</figcaption>
</figure>

How easily a password falls depends on its **entropy**, the number of guesses allowed, and the threat model.

## What is the attacker after?

| Attacker's goal | Example | What it means for defence |
|---|---|---|
| one specific account | a colleague guessing a rival's office login | per-account limits work |
| any account of one person | an enemy hunting for your weakest account anywhere | reuse is the danger; one leak exposes all |
| any account on one system | a fraudster wanting any account at a target bank to launder money through | per-account limits are not enough |
| any account on any system | spammers wanting any mailbox; a spy wanting any foothold in a company | weak passwords anywhere get found |
| from one breach to the next | an intruder moving from a foothold to higher-value systems | internal passwords and secrets matter |
| denial of service | locking real users out, one account or all | your own lockout rules become the weapon |

## Lockout, throttling or monitoring?

| Response to guessing | Good for | Risk |
|---|---|---|
| **lockout** after N failures | bank cards, where a new card is cheap | anyone can lock you out on purpose; stale credentials in a script lock accounts by accident |
| **throttling**: growing delays, per account and per source | most websites | a patient or widely distributed attacker still gets through slowly |
| **protective monitoring**: alert, don't block | military and critical systems an enemy might jam with false logins | someone has to watch and respond |

Research on doing this well, by Microsoft's Tian, Herley and Schechter, suggests:

- Penalise guesses of **common** passwords harder, or attackers gain by trying them first.
- Protect accounts with **weak** passwords more aggressively.
- Don't punish a client that repeats the **same** wrong password: that is a person with an old saved password, not an attacker.

Surveys of major sites found that big, competent and payment sites do this best, and content sites worst. NIST's current rule is a ceiling, not a target: at most 100 consecutive failures per account, with throttling and other risk checks preferred to hard lockout.

On a Linux server the same ideas appear as `pam_faillock` in [PAM]({{ site.baseurl }}{% link _modules/07-10-pam.md %}) and as `fail2ban`, which blocks addresses that keep failing [SSH]({{ site.baseurl }}{% link _modules/10-03-ssh.md %}) logins.

## Protecting users from each other

In systems anyone can join, such as phone networks or cash machines, assume the attacker is **already a customer**. Knowing your own password must never help you into someone else's account.

There is a personal side too. Partners and ex-partners can often guess each other's passwords and recovery answers (abuse by partners was covered earlier in this section). Recovery should let an abuse victim take their security back: see and end active sessions, review linked devices, change recovery details.

## Passwords between machines

Machines authenticate to each other too, and these passwords are often worse than people's:

- nothing enforces their quality (the default password of Java's trusted keystore is literally `changeit`);
- development teams share them, and shared test passwords end up in production;
- they sit in scripts and config files, which get copied into file shares, logs and chat.

Big firms can name every key and keep it in a hardware security module, but that costs money, and systems spread across many suppliers make it a coordination problem. Since the book, standard practice has moved to **secrets managers** (a vault service or the cloud provider's own), **short-lived credentials** issued to workloads by identity instead of long-lived passwords, and **secret scanning** that blocks a push containing a key. Bots scan public code repositories for leaked cloud keys continuously, so a leaked key is abused fast.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 80" role="img" aria-label="An attacker phishes a sysadmin, gets onto the admin laptop with malware, reads passwords stored in scripts, and logs in to the production database.">
    <defs><marker id="chain-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M149 50H202" marker-end="url(#chain-head)" />
    <path class="edge" d="M352 50H405" marker-end="url(#chain-head)" />
    <path class="edge" d="M555 50H608" marker-end="url(#chain-head)" />
    <text class="edge-label" x="176" y="22">malware</text>
    <text class="edge-label" x="379" y="22">reads</text>
    <text class="edge-label" x="582" y="22">logs in</text>
    <g class="node node--call"><rect x="1" y="30" width="148" height="40" rx="8" /><text x="75" y="50">phish admin</text></g>
    <g class="node node--muted"><rect x="204" y="30" width="148" height="40" rx="8" /><text x="278" y="50">admin laptop</text></g>
    <g class="node node--call"><rect x="407" y="30" width="148" height="40" rx="8" /><text x="481" y="50">script secrets</text></g>
    <g class="node node--proc"><rect x="610" y="30" width="148" height="40" rx="8" /><text x="684" y="50">production DB</text></g>
  </svg>
  <figcaption>"Spear-phish a sysadmin, then chain your way in"</figcaption>
</figure>

Edward Snowden remarked that breaking into a typical large company was easy: spear-phish a sysadmin, then chain your way in. Most of this section is about the first half. Machine passwords are the second half, so don't neglect them.

> **Key idea:** assume guessing will become unlimited the day your hashes leak, and design limits around the attacker's real goal. Throttle rather than lock out, and treat machine-to-machine secrets as seriously as people's passwords.
