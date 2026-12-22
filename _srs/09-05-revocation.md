---
title: "Revocation"
order: 5
level: recovery
summary: "How to take access away fast without creating a new outage: cached revocation lists, no fail-open, no hand-edited key files, and a host that refuses to revoke itself."
topics: ["revocation", "fail open", "SSH certificates", "KRL"]
takeaways:
  - "Revoking stolen credentials is the fastest way back to control, but a wrong or hostile revocation can lock everyone out."
  - "Never fail open: each node keeps the last good revocation list and works with its best knowledge until better data arrives."
  - "Do not hand-edit `authorized_keys` on servers; keep one source of truth and issue short-lived certificates from a CA."
  - "A host should refuse a revocation list that revokes itself, so the worst an attacker can do is half the fleet."
  - "Replace the list atomically, shard the normal list instead of an emergency one, and allow no exempt accounts."
---

## The tool you need in the worst hour

When an attacker holds valid credentials, the fastest way to get control back is to make those credentials stop working. Revocation is that mechanism. It is also a new way to fail: a wrong revocation can lock out your own people, and a hostile one can lock out everybody.

Take a running example: a stolen SSH key that can log in to a cluster.

## Check online, or push a list

| Design | Strength | Weakness |
|---|---|---|
| **Central check** on every use | the central database is always current | if it is down, every system that needs it is down; the pull to "fail open" is strong |
| **Pushed revocation list**, cached on each node | works with the best data it has, even if the centre is down | there is a delay until the list arrives |

**Failing open** (allowing access when the check cannot run) removes the protection exactly when an attacker can force it. If the validity database depends on a time or epoch service that an attacker can flood, then a successful flood makes revoked credentials work again. Prefer the second design: each node keeps the last good list and goes on with its best knowledge until it gets better data.

A bonus: a pushed list removes the dependency on correct time (see the Clocks module). A wrong clock can make a revoked certificate valid again, or a good one invalid. A file you distribute yourself does not depend on a clock somebody else controls.

## Do not hand-edit key files

It is tempting to log in to ten servers and delete a line from `authorized_keys`. With ten servers it works, with ten thousand it does not, and you never know if you removed the key everywhere. Ground truth smears across the fleet.

Instead:

1. keep one central source of truth for keys and certificates;
2. issue short-lived **certificates** from a CA instead of long-lived raw keys, so most access expires on its own (OpenSSH has supported this for a long time);
3. distribute a revocation list through the same rollout machinery as everything else, with the same rate limits and monitoring.

OpenSSH example (checked against a throwaway CA):

```
$ ssh-keygen -s ca -I alice -n alice -V +1d -z 7 user.pub   # certificate, serial 7, 1 day
$ echo "serial: 7" > spec.txt
$ ssh-keygen -k -f revoked.krl -s ca.pub spec.txt           # build the revocation list
$ ssh-keygen -Q -f revoked.krl user-cert.pub                # query it
user-cert.pub: REVOKED
```

```
# sshd_config on each server
TrustedUserCAKeys /etc/ssh/ca.pub
RevokedKeys       /etc/ssh/revoked.krl
```

Today's cloud and Kubernetes access mostly uses short-lived tokens from an identity provider instead, which is the same idea: make expiry the default, and keep revocation for the emergency.

## Make the revocation tool safe to abuse

If one push can revoke everything, an attacker who controls the push can do exactly that. Build in these limits.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 224" role="img" aria-label="A source of truth publishes a revocation list in shards. Each host checks whether the list revokes the host itself. If yes, it rejects the list and raises an alert. If no, it applies the list by writing a temporary file and renaming it into place.">
    <defs><marker id="rev-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 50H179" marker-end="url(#rev-head)" />
    <path class="edge" d="M351 50H389" marker-end="url(#rev-head)" />
    <path class="edge" d="M571 50H609" marker-end="url(#rev-head)" />
    <path class="edge" d="M480 80V138" marker-end="url(#rev-head)" />
    <text class="edge-label" x="590" y="38">no</text>
    <text class="edge-label" x="500" y="114">yes</text>
    <g class="node node--muted"><rect x="1" y="25" width="140" height="50" rx="8" /><text x="71" y="50">one source</text></g>
    <g class="node node--proc"><rect x="181" y="20" width="170" height="60" rx="8" /><text x="266" y="40">revocation</text><text x="266" y="62">list shards</text></g>
    <g class="node node--call"><rect x="391" y="20" width="180" height="60" rx="8" /><text x="481" y="40">does it revoke</text><text x="481" y="62">this host?</text></g>
    <g class="node node--ok"><rect x="611" y="20" width="127" height="60" rx="8" /><text x="674" y="40">write tmp,</text><text x="674" y="62">rename</text></g>
    <g class="node node--call"><rect x="391" y="140" width="180" height="60" rx="8" /><text x="481" y="160">reject the list</text><text x="481" y="182">and alert</text></g>
  </svg>
  <figcaption>Every host vets a new list before using it. A list that revokes everyone is ignored by everyone</figcaption>
</figure>

- **A host refuses a list that revokes itself.** An attacker's best move is then to revoke half the fleet, which leaves at least half working, and half is far easier to restore than all.
- **Replace atomically.** Write the new list to a temporary file and rename it into place, so a crash mid-update never leaves a half-written file.
- **One list, sharded.** Do not build a special "emergency" list that you almost never use. Split the normal list into shards so an emergency touches only a small update, through the same path you use daily.
- **No exempt accounts.** A "special" account that skips revocation (for example, for senior staff) is a prize for an attacker, and a hole in every other control.

> **Note:** revoking at once is not always the right first move in a real compromise: it can tip off the attacker. When to revoke belongs to the Recovery & aftermath section.

> **Key idea:** revoke with a cached list that you distribute like any other state, never fail open, and make each host able to say no to a revocation that would lock out the whole fleet.
