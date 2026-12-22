---
title: "Config push"
order: 4
level: least-privilege
summary: "A worked example: five ways to get a config file onto a fleet, how much power each gives the automation, and how signing and a rate limiter split the trust."
topics: ["configuration", "forced command", "signing", "canary"]
takeaways:
  - "Safe config push: version control, review, canary hosts, health checks, then widen gradually."
  - "Automation logged in over SSH as the service user can do anything, and its stolen credentials own every web server."
  - "An SSH key with `restrict,command=` runs only the named program, whatever the client asks for; log a hash of the config."
  - "Pull-based GitOps gives the agent only a read credential, so nobody writes into production from outside."
  - "Split trust: a separate signer, a per-host rate-limit token and the binary pipeline, so one compromise cannot ship fleet-wide."
---

## The task

You need to distribute a web server config to many hosts. The safe workflow is well known: keep the file in version control, review every change, push to a few **canary** hosts first, health-check them, then widen gradually. The automation that does the pushing needs some access to every host. The question is **how much**, and the answer depends on the API you give it.

## Five ways to do it

| Option | API size | Reuses what exists? | Scales | Audit | Least privilege |
|---|---|---|---|---|---|
| Automation logs in over SSH as the service user | large (whole shell) | yes | moderate | poor | poor |
| Ship the config as a package or image through your update channel | depends on the channel | usually | good, reusable | good | varies |
| SSH key locked to one forced command | tiny | no, a script to write | hard past a few actions | good | good |
| Small agent or sidecar that accepts a config over mutual TLS | small | no, another daemon | moderate | good | good |
| The server itself exposes a "load config" endpoint | small | no, code in the server | moderate | good | good |

A modern variant of the update-channel option is **pull-based GitOps** (for example Argo CD or Flux): an agent inside the environment pulls the reviewed repository and applies it. Nobody holds a credential that can write into production from outside; the agent holds only a read credential to the repo.

### Why the shell option is the worst

Automation with a login on every host can stop the server, start another program in its place, read anything the service can read, and a bug in the script can take the whole fleet down at once. Stealing the automation's credentials equals owning every web server.

### The forced command

An SSH key can be tied to one program. The client can ask for any command; the server runs only the program you named:

```
# ~deploy/.ssh/authorized_keys on each web host
restrict,command="/usr/local/bin/apply-config" ssh-ed25519 AAAAC3...  config-pusher
```

`restrict` turns off terminals, port forwarding and agent forwarding in one word. The script reads the config from standard input, checks it, logs a hash of it, writes it and reloads the server:

```
#!/bin/sh
set -eu
tmp=$(mktemp /var/lib/webcfg/incoming.XXXXXX)
head -c 1048576 > "$tmp"                       # size cap
sum=$(sha256sum "$tmp" | cut -d' ' -f1)
logger -t apply-config "client=${SSH_CLIENT%% *} sha256=$sum"
# validate "$tmp" with your server's own syntax check, then move into place and reload
```

If the caller runs `ssh host 'cat /etc/passwd'`, the original text only shows up in `$SSH_ORIGINAL_COMMAND` and the script ignores it. Logging the hash of the file is enough to reconstruct the action later, and it ties each push back to a commit.

> **Note:** this pattern does not grow well. Ten different admin actions means ten key and script pairs, and you start inventing your own protocol over SSH. At that point move to an RPC framework such as gRPC and a proper authentication layer.

## Split trust between the roles

A narrow endpoint still obeys whoever can reach it. A compromised pusher could send a malicious config. Add checks that the pusher cannot fake:

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 204" role="img" aria-label="A reviewed commit goes to a signer, which signs the config. The pusher sends it to the receiver on each host. The receiver accepts it only if the signature is valid and a bearer token from an independent rate limiter is present for that host. The rate limiter sits above the receiver and issues a token per host.">
    <defs><marker id="cfg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 140H199" marker-end="url(#cfg-head)" />
    <path class="edge" d="M331 140H399" marker-end="url(#cfg-head)" />
    <path class="edge" d="M531 140H599" marker-end="url(#cfg-head)" />
    <path class="edge" d="M666 60V98" marker-end="url(#cfg-head)" />
    <text class="edge-label" x="165" y="128">sign</text>
    <text class="edge-label" x="365" y="128">push</text>
    <text class="edge-label" x="565" y="128">verify</text>
    <text class="edge-label" x="720" y="84">token</text>
    <g class="node node--proc"><rect x="1" y="120" width="130" height="40" rx="8" /><text x="66" y="140">review + Git</text></g>
    <g class="node node--call"><rect x="201" y="120" width="130" height="40" rx="8" /><text x="266" y="140">signer</text></g>
    <g class="node node--proc"><rect x="401" y="120" width="130" height="40" rx="8" /><text x="466" y="140">pusher</text></g>
    <g class="node node--ok"><rect x="601" y="120" width="130" height="40" rx="8" /><text x="666" y="140">receiver</text></g>
    <g class="node node--call"><rect x="581" y="20" width="170" height="40" rx="8" /><text x="666" y="40">rate limiter</text></g>
  </svg>
  <figcaption>Three independent parties: the signer vouches for content, the rate limiter for pace, the pusher only carries</figcaption>
</figure>

- **Sign the config separately from the pusher.** The receiver checks the signature, so a compromised pusher cannot make a host run a config nobody approved. Today you can do this with Sigstore (`cosign sign-blob`) or a plain detached signature with a key held by the signer.
- **Require a per-host token from an independent rate limiter.** It is a signed, short-lived note saying "this host may take a change now". A bug in the rollout tool then cannot hit every host at once. A rate limiter written once and tested well can guard config pushes, binary rollouts and reboots.
- **Reuse the binary pipeline** when the cadence allows it: everything you add to the artifact pipeline (canaries, signing, provenance, audit) then protects config too. If config must change much faster than binaries (a deny list, say), you may need a second channel.

The CI/CD course covers canaries and gradual rollouts in [Rollout strategies]({{ site.baseurl }}{% link _cicd/13-03-rollout-strategies.md %}).

> **Key idea:** choose the smallest API that does the job, so the automation that pushes config cannot do anything else. Then separate who signs, who paces and who carries, so no single compromise can ship a bad change fleet-wide.
