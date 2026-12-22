---
title: "Not as root"
order: 1
level: running-containers
summary: "Why a container process should not be UID 0: USER and numeric IDs, what root inside still reaches, the gid 0 surprise, and the flags that cut it down."
topics: ["USER", "UID 0", "no-new-privileges", "least privilege"]
takeaways:
  - "Most images run as UID 0; a non-root process needs the fence to fail and an escalation, root only needs the fence to fail."
  - "Set a numeric `USER 10001:10001` in the image; Kubernetes `runAsNonRoot` cannot check a name."
  - "`--user 1000` alone means group 0; always give both numbers, like `--user 1000:1000`."
  - "Add `no-new-privileges` so `execve` can never gain rights through setuid or file capabilities."
  - "Fixes for \"needs root\": low ports work non-root on Docker, build packages in, chown at build time, or use rootless."
---

## Root is the default, and it hurts

A container starts as the user its image says. Most images say nothing, so the process is **UID 0**. That is the same UID 0 the host kernel sees (unless a user namespace remaps it, see the Linux isolation section): the kernel checks the number, not the name or the box around it.

```
$ docker run --rm alpine:3 id
uid=0(root) gid=0(root) groups=0(root),0(root),1(bin),2(daemon),3(sys),4(adm),...
```

Root in a container is not root on the host, because namespaces, capabilities, seccomp and an LSM fence it in. But every fence is a layer that can have a bug or a hole in its configuration. A non-root process needs the fence to fail **and** a privilege escalation. A root process only needs the fence to fail.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 204" role="img" aria-label="Two attack paths from a flaw in the application. If the process runs as root, one fence failure, such as a runtime bug or a bad mount, gives root on the host. If it runs as a non-root user, the attacker must also find a local privilege escalation inside the container before the same fence failure helps.">
    <defs><marker id="nr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M150 60H238" marker-end="url(#nr-head)" />
    <path class="edge" d="M398 60H440" marker-end="url(#nr-head)" />
    <path class="edge" d="M150 150H238" marker-end="url(#nr-head)" />
    <path class="edge" d="M398 150H428" marker-end="url(#nr-head)" />
    <path class="edge" d="M548 150H588" marker-end="url(#nr-head)" />
    <text class="edge-label" x="194" y="46">as root</text>
    <text class="edge-label" x="194" y="136">non-root</text>
    <g class="node node--muted"><rect x="1" y="38" width="148" height="44" rx="8" /><text x="75" y="60">app flaw (RCE)</text></g>
    <g class="node node--call"><rect x="240" y="38" width="158" height="44" rx="8" /><text x="319" y="60">fence fails</text></g>
    <g class="node node--proc"><rect x="442" y="38" width="170" height="44" rx="8" /><text x="527" y="60">root on host</text></g>
    <g class="node node--muted"><rect x="1" y="128" width="148" height="44" rx="8" /><text x="75" y="150">app flaw (RCE)</text></g>
    <g class="node node--ok"><rect x="240" y="128" width="158" height="44" rx="8" /><text x="319" y="150">local priv-esc</text></g>
    <g class="node node--call"><rect x="430" y="128" width="118" height="44" rx="8" /><text x="489" y="150">fence fails</text></g>
    <g class="node node--proc"><rect x="590" y="128" width="148" height="44" rx="8" /><text x="664" y="150">root on host</text></g>
  </svg>
  <figcaption>A non-root user adds one more step the attacker must win; it never replaces the fences</figcaption>
</figure>

## Setting the user

Build time is the best place, because the choice travels with the image:

```dockerfile
FROM alpine:3
RUN addgroup -S -g 10001 app && adduser -S -u 10001 -G app -h /app -s /sbin/nologin app
WORKDIR /app
COPY --chown=app:app hello.txt .
USER 10001:10001
```

On Debian-based images the same is `groupadd --system --gid 10001 app && useradd --system --uid 10001 --gid app --no-create-home --shell /usr/sbin/nologin app`. Order matters: install packages as root first, then switch. `COPY` creates files owned by root unless you add `--chown`, so the app user could not write to them (which is what you want for code, and wrong for a data directory).

| Rule | Why |
|---|---|
| Use a **numeric** UID in `USER` | an orchestrator cannot check a name against `/etc/passwd`: Kubernetes `runAsNonRoot` rejects a non-numeric `USER` for exactly this reason |
| Pick a high UID, not shared with the host's real users | with bind mounts, the number is what the host sees on disk |
| No shell, no home, no password for that user | a compromised process gets less to work with |
| No `sudo` in the image | it exists only to undo the previous rule |
| Override at run time with `--user` | works for images you cannot rebuild, if the app does not need to write where root could |

Older guides also show entrypoint scripts that start as root, fix file ownership, then drop to an app user with `gosu` and `exec`. Many official images still do this. It is fine if the script drops privileges before running the app and the app is PID 1 after `exec`; `setpriv` from util-linux or `su-exec` do the same job.

```
$ docker run --rm --user 1000:1000 alpine:3 sh -c 'id; touch /etc/x; touch /tmp/x && echo tmp-ok'
uid=1000 gid=1000 groups=1000
touch: /etc/x: Permission denied
tmp-ok
```

> **Note:** `--user 1000` alone is `1000:0`. The group becomes **gid 0**, the root group, and any file that is group-writable by root is now writable by you (`docker run --rm --user 1000 alpine:3 id` shows `gid=0(root)`). Always give both numbers: `--user 1000:1000`. OpenShift uses gid 0 on purpose for random UIDs, so images built for it make files group-writable; that is a deliberate trade, not a default to copy.

## What root inside still gets

Even with all the fences, a root container process can do more than you might expect. Treat these as the reasons to avoid it:

- **Default capabilities.** Docker keeps a short list of capabilities for root (the mask `a80425fb` you can read in `/proc/self/status` as `CapEff` on current Docker). Among them are `CHOWN`, `DAC_OVERRIDE`, `SETUID` and `NET_RAW`. Section 2 (Linux isolation) explains them and `--cap-drop ALL`.
- **Ownership of bind-mounted host files.** Files from a host directory keep their host owner. Root in the container can read root-owned files the mount exposes and can create root-owned files on the host.
- **Setuid binaries** and anything in the image that is root-owned and writable by root.
- **A bigger kernel attack surface**: some kernel bugs need `CAP_NET_RAW` or `CAP_SYS_ADMIN`-adjacent features only root's capabilities provide.

Containers that really need root are rare. The usual excuses and their fixes:

| Excuse | Better |
|---|---|
| bind to port 80 or 443 | Docker sets `net.ipv4.ip_unprivileged_port_start=0` inside containers, so a non-root process can bind low ports (verified here). On Kubernetes, check that your runtime does the same, or listen on 8080 and let a Service or Ingress map it |
| write to a directory | `chown` it at build time, or use a volume owned by the app UID |
| install packages at start | build them into the image; code installed at run time was never scanned |
| change the host or kernel | that is a privileged system component, not an application: isolate it (the Hosts & operations section) |
| the app "insists" on root | use rootless containers or user namespaces (Linux isolation section), so UID 0 inside maps to an ordinary UID outside |

## Stop privileges growing back

A non-root process can still gain rights through a setuid binary or file capabilities. `no-new-privileges` sets a kernel flag (`NoNewPrivs`) so `execve` can never add privileges, whatever the file says:

```
$ docker run --rm --security-opt no-new-privileges alpine:3 grep NoNewPrivs /proc/self/status
NoNewPrivs:	1
$ docker run --rm alpine:3 grep NoNewPrivs /proc/self/status
NoNewPrivs:	0
```

A hardened baseline for a stateless service, all flags checked on alpine:

```
docker run --rm --init \
  --user 10001:10001 \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --read-only --tmpfs /tmp:rw,noexec,nosuid,size=16m \
  --pids-limit 100 \
  myimage
```

The next module explains `--read-only` and `--tmpfs`; `--pids-limit` and the other limits are in the Linux isolation section. In Kubernetes the same ideas are `runAsNonRoot`, `runAsUser`, `allowPrivilegeEscalation: false` and `capabilities.drop`, covered in the Pod security section.

> **Note:** the Docker daemon itself runs as root by default, and anyone who can talk to it is root (next module). Rootless mode runs the daemon and containers as an ordinary user; it is a different kind of "not root", described in Linux isolation. For the plain Linux view of UIDs and capabilities see [Unix & capabilities]({{ site.baseurl }}{% link _sec/06-02-unix-and-capabilities.md %}) and [Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}).

> **Key idea:** run as a numeric non-root `user:group` from the image, add `no-new-privileges`, and treat root in a container as "root with a fence", because the fence is the part that fails.
