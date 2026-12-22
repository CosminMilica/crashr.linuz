---
title: "Keys & validation"
order: 4
level: trusted-ca
summary: "Offline roots and online intermediates, spare roots for recovery, linting every certificate, and public logs as a second check."
topics: ["key hierarchy", "HSM", "linting", "Certificate Transparency"]
takeaways:
  - "The worst case is theft or misuse of CA keys, so use HSMs and strict access control."
  - "Keep the root offline for scripted two-person ceremonies, and sign daily with online intermediates you can revoke."
  - "A stolen root cannot be replaced after the fact, so place spare roots in the ecosystem years ahead."
  - "Automate issuance end to end so human judgment cannot introduce mistakes or be socially engineered."
  - "Check each certificate with linters like `zlint` and with Certificate Transparency logs that outsiders can read."
---

## Protecting the CA key

The worst thing that can happen to a CA is theft or misuse of its keys, and the second worst is a wrong certificate. Most of the mandatory controls aim at the first: hardware security modules (HSMs) and strict access control. For why hardware key stores exist, see [Guarding keys]({{ site.baseurl }}{% link _sec/18-01-guarding-keys.md %}).

The standard layout is a hierarchy:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 255" role="img" aria-label="Key hierarchy. An offline root key, stored in a vault and used only with two-person approval, signs several online intermediate keys. Each intermediate key signs everyday leaf certificates. A second, spare root already distributed to trust stores sits beside the root and is held in reserve for recovery.">
    <defs><marker id="keys-val-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M230 50V86H120V105" marker-end="url(#keys-val-head)" />
    <path class="edge" d="M230 50V86H340V105" marker-end="url(#keys-val-head)" />
    <path class="edge" d="M120 145V185" marker-end="url(#keys-val-head)" />
    <path class="edge" d="M340 145V185" marker-end="url(#keys-val-head)" />
    <text class="edge-label" x="560" y="125">online, daily use</text>
    <g class="node node--call"><rect x="110" y="10" width="240" height="40" rx="8" /><text x="230" y="30">offline root</text></g>
    <g class="node node--muted"><rect x="440" y="10" width="278" height="40" rx="8" /><text x="579" y="30">spare root, in trust stores</text></g>
    <g class="node node--proc"><rect x="30" y="105" width="180" height="40" rx="8" /><text x="120" y="125">intermediate A</text></g>
    <g class="node node--proc"><rect x="250" y="105" width="180" height="40" rx="8" /><text x="340" y="125">intermediate B</text></g>
    <g class="node node--ok"><rect x="20" y="185" width="200" height="40" rx="8" /><text x="120" y="205">leaf certificates</text></g>
    <g class="node node--ok"><rect x="240" y="185" width="200" height="40" rx="8" /><text x="340" y="205">leaf certificates</text></g>
  </svg>
  <figcaption>The root key almost never leaves its vault; the intermediates do the daily work and can be replaced</figcaption>
</figure>

- **offline root**: kept off the network, behind several physical layers, and used only in a scripted ceremony with two-person authorization at each layer
- **online intermediates**: do the daily signing. If one is compromised, you revoke it and issue a new one from the root
- **spare roots**: getting a new root into browsers, TVs and phones takes years, so replacing a stolen root after the fact is not realistic. The team therefore places extra roots into the ecosystem well in advance, and keeps them in reserve. This is the "rotate keys" problem from the Design for recovery section, with a time constant measured in years

## Make humans unable to make mistakes

Human judgment cannot be allowed to influence validation or issuance, otherwise mistakes and social engineering get in. So the system is automated end to end, and the team's attention goes to the correctness of the code and the infrastructure.

**Continuous validation** then checks the output:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 164" role="img" aria-label="Issuance pipeline. A request is validated for domain control, then a pre-signing lint checks the certificate, the CA signs it, a post-signing lint checks it again, and it is written to Certificate Transparency logs and an independent signed audit log. Anyone can watch the public logs; the two internal logs are compared entry by entry.">
    <defs><marker id="keys-pipe-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H148" marker-end="url(#keys-pipe-head)" />
    <path class="edge" d="M269 40H296" marker-end="url(#keys-pipe-head)" />
    <path class="edge" d="M417 40H444" marker-end="url(#keys-pipe-head)" />
    <path class="edge" d="M565 40H592" marker-end="url(#keys-pipe-head)" />
    <path class="edge" d="M700 60V105" marker-end="url(#keys-pipe-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="120" height="40" rx="8" /><text x="61" y="40">validate</text></g>
    <g class="node node--call"><rect x="150" y="20" width="119" height="40" rx="8" /><text x="209" y="40">lint</text></g>
    <g class="node node--proc"><rect x="298" y="20" width="119" height="40" rx="8" /><text x="357" y="40">sign</text></g>
    <g class="node node--call"><rect x="446" y="20" width="119" height="40" rx="8" /><text x="505" y="40">lint</text></g>
    <g class="node node--ok"><rect x="594" y="20" width="164" height="40" rx="8" /><text x="676" y="40">public log</text></g>
    <g class="node node--ok"><rect x="594" y="107" width="164" height="40" rx="8" /><text x="676" y="127">audit log</text></g>
  </svg>
  <figcaption>Lint before and after signing, then record the certificate in a public log and an independent internal one</figcaption>
</figure>

- **linters** such as `zlint` check each certificate against the standards and the Baseline Requirements: a sane lifetime, valid field lengths, required extensions. They run at several points, before and after signing, so a bug in one stage is caught by another
- **Certificate Transparency** (CT): every certificate goes into public, append-only logs. Domain owners and researchers watch them, so a wrong or malicious certificate is found by people outside the CA. Browsers now require proof of logging for trusted certificates
- **independent internal logs**: a second logging system, written separately, whose entries are compared with the first. Logs are signed before they reach storage, so tampering shows

Together these form defense in depth for the output: automation removes the human, linting catches rule violations, the logs let you catch what linting missed.

## Domain validation today

Proving that a requester controls a domain is the core of issuance. The rules keep tightening: DNS CAA records let a domain owner name the CAs allowed to issue for it (RFC 8659), and newer Baseline Requirements ask CAs to check control from several network vantage points, to resist attacks that redirect traffic to one validator. The details change often, so read the current Baseline Requirements before relying on any number.

> **Key idea:** keep root keys offline and plan years ahead for replacement; automate issuance so a person cannot cause an error; and check every certificate with linters and with logs that other people can read.
