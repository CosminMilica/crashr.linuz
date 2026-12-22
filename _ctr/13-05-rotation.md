---
title: "Rotation"
order: 5
level: secrets
summary: "Changing secrets before they leak and revoking them after: zero-downtime rotation, getting apps to reload, short-lived credentials and a leak runbook."
topics: ["rotation", "revocation", "reload", "leak response"]
takeaways:
  - "Rotation caps how long copies in backups, logs and old laptops stay useful, and makes revocation a practised step."
  - "Zero-downtime rotation keeps two valid credentials during the change."
  - "Apps pick up new values by restart, versioned immutable Secrets or rereading the file; test the reload path first."
  - "Short-lived credentials such as dynamic secrets and workload identity beat rotation, since they expire on their own."
  - "In a leak, revoke at the source first; deleting the Kubernetes Secret changes nothing for a copied value."
---

## Why rotate

The longer a secret stays valid, the more copies of it exist: in old backups, old logs, laptops, ex-employees' memories. Rotation caps that window. Revocation answers the emergency: it only works calmly if rotation is routine, because then replacing a value is a practised, safe step, not a risky first time. (This applies to machine credentials. For human passwords, frequent forced changes are no longer advised.)

## Zero-downtime rotation

A password changed in one place breaks every client that still has the old one. Keep **two valid credentials** during the change:

<figure class="flow" style="--w: 760px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="Five steps in order. Issue a new credential, store it, roll the Pods so they use it, check that the old credential is no longer used, and revoke the old credential. A bar under the first four steps shows that both credentials are valid during that period.">
    <defs><marker id="ro-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 40H161" marker-end="url(#ro-head)" />
    <path class="edge" d="M301 40H321" marker-end="url(#ro-head)" />
    <path class="edge" d="M461 40H481" marker-end="url(#ro-head)" />
    <path class="edge" d="M621 40H641" marker-end="url(#ro-head)" />
    <g class="node node--proc"><rect x="1" y="20" width="140" height="40" rx="8" /><text x="71" y="40">issue new</text></g>
    <g class="node node--proc"><rect x="161" y="20" width="140" height="40" rx="8" /><text x="231" y="40">store it</text></g>
    <g class="node node--proc"><rect x="321" y="20" width="140" height="40" rx="8" /><text x="391" y="40">roll Pods</text></g>
    <g class="node node--call"><rect x="481" y="20" width="140" height="40" rx="8" /><text x="551" y="40">old unused?</text></g>
    <g class="node node--ok"><rect x="641" y="20" width="118" height="40" rx="8" /><text x="700" y="40">revoke old</text></g>
    <g class="node node--muted"><rect x="1" y="94" width="620" height="40" rx="8" /><text x="311" y="114">old and new both valid</text></g>
  </svg>
  <figcaption>Overlap the two credentials; revoke the old one only when nothing uses it</figcaption>
</figure>

Ways to hold two credentials: a database with two user names that you alternate, an API that allows two keys per client, or a store that issues each Pod its own short-lived credential (then there is no shared one to rotate).

## Getting the app to pick it up

| Method | How | Note |
|---|---|---|
| Restart on change | a tool such as Reloader watches Secrets and rolls the Deployment; Helm users hash the Secret into a Pod-template annotation | simple, works for env vars too |
| Versioned immutable Secrets | `db-creds-v4`, update the reference, normal rolling update | a rollback restores the old reference; old versions can be deleted later |
| Reread the file | the app watches the mounted file, or rereads on auth failure | no restart; needs the app to support it |
| Sidecar or agent renews | Vault Agent, CSI rotation | the app still has to reload what the file contains |

Test the reload path before you need it: rotate a staging value and check that no request fails.

## Short-lived beats rotated

The best rotation is a credential that expires by itself. Vault and OpenBao dynamic secrets give each Pod a database user with a lease, deleted when the lease ends or when you revoke it. Cloud workload identity and the projected, time-limited service-account token do the same for cloud and API access, with no stored secret at all (the Authentication section has the detail). Revoking a leaked short-lived token is often just waiting a few minutes.

## When a secret leaks

Work from the source outward. Deleting the Kubernetes Secret changes nothing for an attacker who already copied the value.

1. **Revoke at the source first.** Disable the key, change the password or revoke the lease in the system the credential belongs to. This is the step that ends the incident.
2. **Issue a new value** and roll it out as above.
3. **Find out how it leaked** and what it could reach: the Secret's audit log entries, Git history, CI logs, image layers, who had `get` on the Secret, `create pods` or `exec` in the namespace. Check the target system's own log for use of the old credential.
4. **Clean copies.** Old etcd snapshots and backups, old Git commits (history rewrite does not recall clones), image layers in the registry, log stores.
5. **Fix the path**, not only the value: narrow RBAC, move from env to file, remove it from the repository, encrypt at rest.

Think ahead: a **canary secret**, a fake credential that nothing legitimate uses and that alerts when someone tries it, tells you early that Secrets are being read. The Detection & operations section covers audit and alerting.

> **Note:** an old etcd backup holds old values. Rotating a leaked secret makes the backup harmless; encrypting the cluster later does not.

> **Key idea:** make rotation routine by keeping two credentials valid during the change, reload without downtime, prefer credentials that expire on their own, and in a leak revoke at the source before anything else.
