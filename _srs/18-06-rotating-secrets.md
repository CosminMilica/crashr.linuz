---
title: "Rotating secrets"
order: 6
level: recovery-aftermath
summary: "What to rotate after a compromise, in what order, why a password reset is not enough for sessions and tokens, and how phishing-resistant sign-in makes the next incident smaller."
topics: ["credential rotation", "revocation", "MFA", "passkeys"]
takeaways:
  - "Assume the attacker holds credentials of every kind: accounts, service keys, sessions and tokens, crypto keys, device passwords."
  - "Revoke, do not just reset: a password change leaves sessions and OAuth tokens valid."
  - "Rotate in dependency order, since rotating a secret while the one that fetches it is still stolen changes nothing."
  - "Rotate keys that lived on reachable hosts, including TLS and data keys, and watch for logins with retired credentials."
  - "OTP and push MFA can be phished and cookies skip it; aim for FIDO2 keys, passkeys and short-lived credentials."
---

## Assume stolen credentials are in use

Attackers rarely break in with magic: they log in. Phished passwords, stolen cloud keys, reused hashes, copied session tokens. Part of nearly every recovery is making every credential they might hold worthless. The list is longer than most teams expect:

| Kind | Examples | Note |
|---|---|---|
| human accounts | passwords, MFA enrolments, recovery codes, SSH keys | admin accounts first |
| service identities | database users, API keys, cloud access keys, CI tokens | often sit in repos and env files |
| sessions and tokens | web sessions, OAuth refresh tokens, personal access tokens, long-lived cloud sessions | survive a password change unless revoked |
| cryptographic keys | TLS private keys, signing keys, data-encryption keys, SSH host keys | rotate if the host that held them was reachable |
| devices and edges | network gear, out-of-band management, printers | forgotten, often default passwords |
| SaaS | email, chat, ticketing, the code host | each has its own admin panel and audit log |

Where the attacker had a server, assume everything on it, including keys in environment variables and config files, was read. You usually cannot prove a file was not accessed, so rotate conservatively.

## Order matters

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 154" role="img" aria-label="A four-step rotation order. Step one: cut the attacker's current access. Step two: rotate admin and known-compromised credentials. Step three: rotate service secrets and keys, and revoke sessions and tokens. Step four: everyone else, then watch for failed logins that reveal the attacker still trying.">
    <defs><marker id="rot-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 45H178" marker-end="url(#rot-head)" />
    <path class="edge" d="M341 45H368" marker-end="url(#rot-head)" />
    <path class="edge" d="M531 45H558" marker-end="url(#rot-head)" />
    <g class="node node--call"><rect x="1" y="20" width="150" height="50" rx="8" /><text x="76" y="45">1 cut access</text></g>
    <g class="node node--call"><rect x="180" y="20" width="161" height="50" rx="8" /><text x="260" y="45">2 admins</text></g>
    <g class="node node--proc"><rect x="370" y="20" width="161" height="50" rx="8" /><text x="450" y="45">3 services</text></g>
    <g class="node node--ok"><rect x="560" y="20" width="178" height="50" rx="8" /><text x="649" y="45">4 everyone</text></g>
    <text class="edge-label" x="76" y="100">block the path</text>
    <text class="edge-label" x="260" y="100">known bad first</text>
    <text class="edge-label" x="450" y="100">keys + sessions</text>
    <text class="edge-label" x="649" y="100">then watch logins</text>
  </svg>
  <figcaption>Put the most powerful and the known-compromised credentials first, and revoke sessions along with passwords</figcaption>
</figure>

Practical points:

- **Revoke, don't just reset.** Changing a password leaves existing sessions and OAuth tokens valid. Sign users out everywhere, revoke refresh tokens and personal access tokens, and invalidate cloud sessions issued from the old credentials.
- **Rotate in dependency order.** If service A uses secret X to fetch secret Y, rotating Y first with X still stolen changes nothing. Zero-downtime rotation (two valid versions during the changeover) is covered in the Container & Kubernetes Security course: [Rotation]({{ site.baseurl }}{% link _ctr/13-05-rotation.md %}).
- **Directory services have special secrets.** In a Windows domain, the account that signs Kerberos tickets (`krbtgt`) is rotated twice, with a pause between, after a domain-level compromise. Identity providers have signing keys that need the same attention.
- **TLS keys.** If a front-end host was reachable, replace the keys, issue new certificates and revoke the old ones. With automated issuance this is an hour, not a week.
- **Data keys.** If the key that encrypts a database sat on the compromised database server, rotate the key and re-encrypt the data. The old ciphertext is only as safe as the old key.
- **Hunt the hiding places.** Keys in source code, CI variables, wiki pages and chat history. Scan for them, and move them to a secrets manager as part of the fix.
- **Watch the old credentials.** After rotation, any login attempt with a retired credential is a signal that the attacker is still trying.

## Make the next rotation small

A one-time reset for thousands of people is disruptive. Single sign-on reduces the work to one account per person, but introducing SSO in the middle of an incident is slow, so it is usually a long-term item. Quicker wins for the short term:

- **Multi-factor authentication** on email, the identity provider, the code host and every admin path. Failed second-factor prompts also tell you when an attacker is still trying.
- Be aware that **one-time codes and push approvals can be phished in real time**, and that stolen session cookies skip MFA completely. The long-term answer is **phishing-resistant** sign-in: FIDO2 security keys and passkeys, bound to the real site's address, with short session lifetimes and device binding where available (see [Managers and passkeys]({{ site.baseurl }}{% link _sec/03-11-managers-and-passkeys.md %})).
- **Short-lived credentials** (workload identity, tokens that expire in minutes) leave little to rotate.
- **Careful with password history.** Directories keep hashes of old passwords. If an attacker has them and can crack them, patterns such as `Summer2026` followed by `Winter2026` predict the new password. Prefer moving to passwordless over asking for a "new password".

> **Key idea:** after a compromise, revoke access in order of power, kill sessions and tokens as well as passwords, rotate keys that lived on reachable hosts, and use the recovery to move toward phishing-resistant, short-lived credentials.
