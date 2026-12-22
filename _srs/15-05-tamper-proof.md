---
title: "Tamper-proof logs"
order: 5
level: investigating
summary: "Attackers erase their tracks first. Ship logs off the host at once, store them write-only and immutable, make tampering detectable, and treat a silent log as an alarm."
topics: ["immutable logs", "WORM", "hash chain", "log shipping"]
takeaways:
  - "Intruders erase logs early, so a log the attacked machine can rewrite is evidence the attacker controls."
  - "Ship logs off the host at once to a collector in a separate trust domain with its own admins."
  - "Use write-only credentials and WORM storage such as S3 object lock in COMPLIANCE mode that even root cannot shorten."
  - "Hash chains or signed digests make edits detectable, since changing any line breaks every later one."
  - "Alarm on silence: missing heartbeats, sequence gaps, volume drops and changes to logging config."
---

## The first thing an intruder touches

Once an attacker has a foothold, one of their first jobs is to delete or edit the logs on that machine. A log that the attacked machine can rewrite is evidence that the attacker controls. So design the logging so that it is **hard to alter after the fact**, and so that any change leaves its own trace. (Old mainframes printed log lines on paper; an intruder across the network could not burn it. The modern goal is the same.)

<figure class="flow" style="--w: 756px">
  <svg viewBox="-2 -2 756 194" role="img" aria-label="A log path built to resist tampering. A host writes events locally and a shipper sends them at once through a write-only credential to an archive in a separate account, where object lock prevents deletion until the retention period ends. A verifier checks hash chains and alerts if a host goes silent. A compromised host can erase its local copy but not the archive.">
    <defs><marker id="tp-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 50H191" marker-end="url(#tp-head)" />
    <path class="edge" d="M331 50H401" marker-end="url(#tp-head)" />
    <path class="edge" d="M541 50H611" marker-end="url(#tp-head)" />
    <path class="edge" d="M681 76V128" marker-end="url(#tp-head)" />
    <path class="edge" d="M71 76V128" stroke-dasharray="6 5" marker-end="url(#tp-head)" />
    <text class="edge-label" x="720" y="108">check</text>
    <text class="edge-label" x="106" y="108">wipe</text>
    <g class="node node--proc"><rect x="1" y="24" width="140" height="52" rx="8" /><text x="71" y="42">host</text><text x="71" y="62">local log</text></g>
    <g class="node node--proc"><rect x="191" y="24" width="140" height="52" rx="8" /><text x="261" y="42">shipper</text><text x="261" y="62">sends at once</text></g>
    <g class="node node--call"><rect x="401" y="24" width="140" height="52" rx="8" /><text x="471" y="42">collector</text><text x="471" y="62">append only</text></g>
    <g class="node node--ok"><rect x="611" y="24" width="140" height="52" rx="8" /><text x="681" y="42">WORM archive</text><text x="681" y="62">no delete</text></g>
    <g class="node node--muted"><rect x="1" y="130" width="160" height="44" rx="8" /><text x="81" y="152">local copy gone</text></g>
    <g class="node node--ok"><rect x="561" y="130" width="190" height="44" rx="8" /><text x="656" y="152">verifier + alerts</text></g>
  </svg>
  <figcaption>The attacker can wipe what lives on the host; the copy that left already is out of reach</figcaption>
</figure>

## Four layers of protection

| Layer | What it does | How |
|---|---|---|
| **Ship at once** | the window in which an attacker can erase a record is seconds, not days | forward from the host to a collector over TLS; buffer on disk if the link drops |
| **Separate trust domain** | owning the host must not mean owning the archive | the collector and storage live in a different account or project, with their own admins |
| **Write-only, append-only** | senders can add, never read, edit or delete | write-only credentials; storage with **WORM** (write once, read many), e.g. object-lock buckets in retention mode |
| **Detectable changes** | if something is altered anyway, you notice | hash chains or signed digests; alerts on gaps; a separate audit trail for any permitted edit |

A shell sketch of a hash chain: each line stores a hash of the previous hash and its own message, so editing or removing any line breaks every later one (tested here with `shasum`; real systems sign the chain head and store it elsewhere):

```
prev=0000...0000                      # 64 zeros
for m in "login alice" "sudo alice" "read /etc/shadow"; do
  h=$(printf '%s %s' "$prev" "$m" | shasum -a 256 | cut -d' ' -f1)
  printf '%s|%s\n' "$h" "$m" >> chain.log
  prev=$h
done
# verify: recompute from the start; the first mismatch is the tampered line
```

Real building blocks: `rsyslog` or journald forwarding to a remote receiver (journald also has Forward Secure Sealing, which signs the journal in sealed blocks), cloud audit trails with **log file integrity validation** (digests signed per hour), and storage buckets with object lock in compliance mode, which even the account root cannot shorten. For S3 (the bucket must be created with object lock enabled):

```
aws s3api put-object-lock-configuration --bucket org-log-archive \
  --object-lock-configuration '{"ObjectLockEnabled":"Enabled","Rule":{"DefaultRetention":{"Mode":"COMPLIANCE","Days":365}}}'
```

> **Note:** harden the log system more than anything it watches: it is now the best target in the building. Keep admin rights to it small, require approval for changes (see the Least privilege section), and log its own admin actions to a second place.

## Silence is a signal

Missing logs are among the clearest signs of tampering, so monitor them:

- **heartbeats**: alert when a host or service that normally logs sends nothing for N minutes
- **sequence numbers or counters** per source: a jump means lost or removed lines
- **volume per source** against its baseline: a sudden drop (log level changed) or flood (log injection, noisy attacker)
- **changes to logging config** (agent stopped, `auditd` rules cleared) are high-severity events themselves

The same checks catch plain failures, such as a full disk or a crashed agent, which is why this is a reliability measure as much as a security one. Logs are often the last thing anyone looks at until the day they are the only thing that matters.

> **Key idea:** assume the intruder will try to erase the evidence: send logs off the host immediately, keep them where no host credential can delete them, make edits detectable, and alarm on silence.
