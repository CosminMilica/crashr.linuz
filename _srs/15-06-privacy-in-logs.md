---
title: "Privacy in logs"
order: 6
level: investigating
summary: "Logs hold personal data. Collect what investigations need, scrub what they do not, pseudonymise identities, encrypt sensitive fields and control who can read the logs."
topics: ["data minimisation", "pseudonymisation", "redaction", "crypto-shredding"]
takeaways:
  - "Logs are personal data under the same laws and breach duties as your database, so agree the policy with privacy and legal first."
  - "The safest data is data you never log; redact secrets at the source and test redaction on real samples."
  - "Pseudonymise with a keyed HMAC so you can follow one user without reading their email; keep the key apart."
  - "Public-key encrypt with a new key pair per day so readers need a specific key, and destroy it to crypto-shred."
  - "Metadata like who contacted which clinic is sensitive too, and read access to logs should itself be logged."
---

## Logs are a data store

The more complete a log is, the more useful it is to an investigator, and the more it reveals about people: who was online, what they opened, from which device and place. Logs are therefore personal data, subject to the same laws (GDPR and similar rules) and the same breach duties as the main database. Immutability makes this sharper: you want records that cannot be edited, yet people may have the right to have theirs erased. Agree the policy with privacy and legal staff before you build, and write it down.

<figure class="flow" style="--w: 756px">
  <svg viewBox="-2 -2 756 134" role="img" aria-label="A log event passes through privacy steps before storage: raw event, drop and redact secrets, pseudonymise identifiers with a keyed hash, encrypt sensitive fields with a short-lived key, then store with access control and audit.">
    <defs><marker id="pl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M111 56H151" marker-end="url(#pl-head)" />
    <path class="edge" d="M281 56H321" marker-end="url(#pl-head)" />
    <path class="edge" d="M451 56H491" marker-end="url(#pl-head)" />
    <path class="edge" d="M621 56H661" marker-end="url(#pl-head)" />
    <g class="node node--proc"><rect x="1" y="26" width="110" height="60" rx="8" /><text x="56" y="48">raw</text><text x="56" y="68">event</text></g>
    <g class="node node--call"><rect x="151" y="26" width="130" height="60" rx="8" /><text x="216" y="48">drop and</text><text x="216" y="68">redact</text></g>
    <g class="node node--call"><rect x="321" y="26" width="130" height="60" rx="8" /><text x="386" y="48">pseudonymise</text><text x="386" y="68">user IDs</text></g>
    <g class="node node--call"><rect x="491" y="26" width="130" height="60" rx="8" /><text x="556" y="48">encrypt</text><text x="556" y="68">fields</text></g>
    <g class="node node--ok"><rect x="661" y="26" width="90" height="60" rx="8" /><text x="706" y="48">store</text><text x="706" y="68">+ ACL</text></g>
  </svg>
  <figcaption>Do the privacy work in the pipeline, at write time, not as a clean-up job afterwards</figcaption>
</figure>

## Tools, from cheap to strong

| Technique | What it gives | Catch |
|---|---|---|
| **Do not log it** | the safest data is data you never stored | the investigator may later miss it; decide with them which fields are needed |
| **Redact at the source** | passwords, tokens, card numbers, health data never reach the store | patterns miss formats; test redaction with real samples, in CI |
| **Pseudonymise** | replace an identifier with a keyed hash (HMAC): a debugger sees `u_0d4aa054`, can still follow one user through a session, cannot read the email | the same user stays linkable across logs, and whoever holds the key can reverse a guess; keep the key apart and rotate it |
| **Truncate or generalise** | keep the network part of an IP, the date but not the time | cuts investigative value; do it for debug logs, not for audit logs |
| **Encrypt fields** | sensitive values readable only with a key | key management becomes critical: see below |
| **Strict access and audit** | read access to logs is itself logged and justified | logs usually have far too many readers |

A short example of redact plus pseudonymise (tested):

```python
import hmac, hashlib, re
key = b"rotate-me-daily"                      # from a secret store in real life
pseud = lambda v: hmac.new(key, v.encode(), hashlib.sha256).hexdigest()[:12]
event["user"] = pseud(event["user"])           # alice@example.com -> 0d4aa054c589
event["auth"] = "[redacted]"
event["msg"]  = re.sub(r"\b(?:\d[ -]?){13,16}\b", "[card]", event["msg"])
```

The same can be done centrally in the pipeline: OpenTelemetry Collector processors, Vector, Fluent Bit or Logstash filters can drop, hash or mask attributes before data leaves your network.

## Encrypt so that the bulk stays closed

The book's neat idea uses **public-key encryption**: every writer holds only a public key and can add data, while reading needs the private key. If you make a **new key pair per day** (or per week), a debugger who needs yesterday's logs can be given yesterday's key, but nobody can read years of logs in one go. It also gives you **crypto-shredding**: to erase a period, destroy its private key; ciphertext in immutable storage becomes unreadable without touching the archive. Store the private keys in an HSM or key management service with approvals (see the Least privilege section), because they now guard everything.

## Logs about the people who watch

Egress proxies, DNS logs and EDR see employees' activity. Tailor detection to malicious content, discuss proxy and endpoint logging with legal early, and avoid looking at personal content while triaging alerts.

> **Note:** metadata is sensitive too. Who contacted which lawyer, clinic or dating site is a story even without message text. Treat access patterns as data about people.

> **Key idea:** keep the facts an investigation needs and scrub the rest in the pipeline: redact secrets, pseudonymise identities, encrypt sensitive fields under short-lived keys, and put the logs themselves behind access control and audit.
