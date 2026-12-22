---
title: "Flaws & secrets"
order: 4
level: running-containers
summary: "Containers do not fix application bugs: what a compromised app can do, runtime behaviour monitoring, and how a secret reaches a running container (env vars versus files)."
topics: ["app vulnerabilities", "runtime detection", "secrets", "env vars"]
takeaways:
  - "Containers do not fix app bugs; they change what a compromised app gets next, so limit each follow-up step."
  - "Watch for what is not in the image: a shell in a web server, a new listener, writes outside known paths."
  - "`-e SECRET=...` shows in `docker inspect` and `/proc/PID/environ`; a read-only file or tmpfs mount is better."
  - "Plain Compose `secrets:` is just a read-only bind mount; Swarm secrets are encrypted and sent to a tmpfs."
  - "Give one narrow, short-lived, rotatable credential per service, never log it, and assume a compromise exposes it."
---

## The app is still the weakest part

Namespaces and cgroups wrap a process; they do not repair it. A container running a vulnerable web app still suffers SQL injection, cross-site scripting, a deserialisation bug or a leaked dependency exactly like the same app on a VM. NIST says it plainly: this is not a flaw of containers, only ordinary software flaws inside one.

What the container changes is **what the attacker gets next**, and how fast things happen:

| After the app is compromised, the attacker... | What limits them |
|---|---|
| reads files and environment of the container | secrets passed in, read-only mounts, small images with no tools |
| writes and runs a tool | read-only root, `noexec` tmpfs, no package manager |
| becomes root | non-root user, `no-new-privileges`, dropped capabilities |
| attacks neighbours and the host | network separation, no host mounts, seccomp and LSMs (Linux isolation section) |
| calls out to download more | egress controls (previous module) |
| uses the app's own credentials | short-lived, narrow credentials; log and alert |

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="Defence in depth against a compromised app. A flaw in the app gives code execution. Four controls then each cut off a goal: a read-only filesystem blocks dropping tools, a non-root user blocks privilege gain, network policy blocks lateral movement and egress, and runtime detection raises an alarm on the unexpected behaviour.">
    <defs><marker id="af-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M160 80H186V45H210" marker-end="url(#af-head)" />
    <path class="edge" d="M160 80H210" marker-end="url(#af-head)" />
    <path class="edge" d="M160 80H186V115H210" marker-end="url(#af-head)" />
    <path class="edge" d="M390 45H410V70H450" marker-end="url(#af-head)" />
    <path class="edge" d="M390 80H450" marker-end="url(#af-head)" />
    <path class="edge" d="M390 115H410V90H450" marker-end="url(#af-head)" />
    <g class="node node--call"><rect x="1" y="58" width="158" height="44" rx="8" /><text x="80" y="80">app code exec</text></g>
    <g class="node node--proc"><rect x="212" y="30" width="178" height="30" rx="8" /><text x="301" y="45">read-only root</text></g>
    <g class="node node--proc"><rect x="212" y="65" width="178" height="30" rx="8" /><text x="301" y="80">non-root user</text></g>
    <g class="node node--proc"><rect x="212" y="100" width="178" height="30" rx="8" /><text x="301" y="115">network limits</text></g>
    <g class="node node--ok"><rect x="452" y="58" width="200" height="44" rx="8" /><text x="552" y="80">runtime detection</text></g>
  </svg>
  <figcaption>Controls cut off attacker goals one by one; detection watches whatever still gets through</figcaption>
</figure>

## Containers need app-aware detection

Host-based tools built for long-lived servers struggle with containers that live for minutes, have private PID and mount namespaces and are replaced instead of patched. NIST asks for **container-aware** monitoring that learns each app's normal profile, then flags:

- a process that is not in the image (a shell in a web server, `curl`, `nc`);
- unexpected system calls, or writes outside the known writable paths;
- a new network listener, or traffic to a new destination;
- changes to files that should never change, and malware files.

Today this is done with eBPF-based sensors and rule sets such as Falco or Tetragon (the Hosts & operations section covers them), with image scanning and patching as the first line (the Images & registries section). A read-only root filesystem makes the "unexpected write" rule cheap: any write outside `/tmp` and the volumes is already abnormal.

Two cheap habits: keep a debug image and use `docker exec` or an ephemeral debug container rather than shipping `bash`, `curl` and `apt` in production images; and set resource limits so a bug cannot become a denial of service on the host (Linux isolation).

## Secrets at run time

A secret is anything that grants access: a database password, an API key, a TLS private key, a cloud token. How it arrives in the container decides who else can read it.

| Method | Who can see it | Verdict |
|---|---|---|
| baked into the image (`ENV`, `COPY`, a build arg) | everyone who can pull the image, forever, in the layer history | never (build-time secrets are in the Images & registries section) |
| `-e NAME=value` / `environment:` | `docker inspect`, `/proc/PID/environ`, child processes, crash dumps and any log line that prints the environment | avoid for real secrets |
| a file in a read-only mount or a tmpfs | processes in the container that can read that path, and whoever controls the mount source | preferred |
| an orchestrator or vault that mounts files per container | the same, with audit, rotation and revocation | best |
| the app calls a secret manager with a short-lived identity | the app only; nothing stored in the container | best where available |

Verified here:

```
$ docker run -d --name e -e SECRET=hunter2 alpine:3 sleep 20
$ docker inspect -f '{% raw %}{{.Config.Env}}{% endraw %}' e
[SECRET=hunter2 PATH=/usr/local/sbin:...]
$ docker run --rm -e SECRET=hunter2 alpine:3 sh -c 'cat /proc/1/environ | tr "\0" "\n" | grep SECRET'
SECRET=hunter2
```

Anyone with access to the Docker API sees the first; anyone who gets a shell in the container sees the second. A **file** is better, and the app can still be told where it lives with an environment variable (`DB_PASSWORD_FILE=/run/secrets/db_pw`, a convention many official images follow).

Docker Compose has a `secrets:` key. Check what it really does:

```yaml
services:
  app:
    image: alpine:3
    secrets: [db_pw]
secrets:
  db_pw:
    file: ./pw.txt
```

```
$ docker compose up        # inside the container
/run/secrets/db_pw        # file, mode read-only; no db_pw in the environment
```

With plain Compose the file is a **read-only bind mount** of the host file, so it is as protected as the host file is, not an encrypted store. Docker Swarm secrets are different: they are encrypted in the cluster's store and delivered to a tmpfs on the node running the task. For your own tmpfs-backed secret directory, `--mount type=tmpfs,dst=/run/s,tmpfs-mode=0700` works.

Rules that apply whichever way you deliver them:

1. **Least privilege per secret**: a credential per service, scoped to what it needs.
2. **Short-lived and rotatable**: you must be able to change one without rebuilding images; prefer tokens that expire (cloud workload identity, Vault leases) over static keys.
3. **Never log them**: scrub environment dumps and `docker inspect` output in tickets.
4. **Keep them out of the build**: `docker history` shows every `ENV` and `ARG`; BuildKit secret mounts avoid that.
5. **Assume a compromised container exposes its secrets**: that is why they should be narrow and revocable.

Kubernetes has its own Secret objects, encryption at rest and external stores; those are the Secrets section.

> **Key idea:** containers do not patch the app inside them; shrink what a compromised app can reach, watch for behaviour that is not in the image, and hand secrets over as short-lived files, not environment variables.
