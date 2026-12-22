---
title: "Mounts & flags"
order: 2
level: running-containers
summary: "Read-only roots, tmpfs, bind mounts, the Docker socket, --privileged and --device: what each run flag really grants and the safe default for each."
topics: ["--read-only", "docker.sock", "--privileged", "bind mounts"]
takeaways:
  - "`--read-only` plus `--tmpfs /tmp:rw,noexec,nosuid,size=16m` limits where an attacker can write; `noexec` only raises the bar."
  - "Prefer `--mount` to `-v`, and add `readonly`; a bind mount hands over host files with host ownership."
  - "The Docker socket is root on the host, and `:ro` does not help; use a socket proxy or a daemonless builder."
  - "`--privileged` grants all capabilities and devices with no seccomp or AppArmor; grant one `--device` or one capability instead."
  - "`--pid=host`, `--network=host` and `--ipc=host` each remove a fence; audit with `docker inspect` on `HostConfig`."
---

## A read-only root filesystem

Most attacks that land code in a container need to **write**: drop a script, replace a binary, edit a config. If the root filesystem is read-only, the attacker has fewer places to do that, and every write the app really needs is a place you chose.

```
$ docker run --rm --read-only alpine:3 touch /x
touch: /x: Read-only file system
```

Apps do need scratch space. Give them a **tmpfs** (memory-backed, gone when the container stops) with only the options they need:

```
$ docker run --rm --read-only --tmpfs /tmp:rw,noexec,nosuid,size=16m alpine:3 sh -c \
    'touch /tmp/x && echo ok; mount | grep " /tmp "; cp /bin/true /tmp/t; /tmp/t'
ok
tmpfs on /tmp type tmpfs (rw,nosuid,nodev,noexec,relatime,size=16384k)
sh: /tmp/t: Permission denied
```

`noexec` stops running a binary from there, `nosuid` ignores setuid bits, `size` caps memory use. `noexec` is not a seal: an interpreter (`sh script`, `python x.py`) or the dynamic loader can still run code from a `noexec` mount, so it raises the bar and no more. Docker still manages `/etc/hosts`, `/etc/resolv.conf`, `/proc` and `/dev/shm` for you under `--read-only`.

NIST's guide asks for read-only roots for a second reason: if a container's filesystem always equals its image, you audit the **image once** instead of every running container, and any write to a mounted path stands out for runtime detection. The Kubernetes setting is `readOnlyRootFilesystem: true`.

## Volumes and bind mounts

| Kind | Syntax | Notes |
|---|---|---|
| named volume | `-v data:/var/lib/app` | Docker owns the storage; fine for app data |
| bind mount | `--mount type=bind,src=/srv/cfg,dst=/cfg,readonly` | a **host path** inside the container |
| tmpfs | `--tmpfs /tmp` | memory only |

Prefer `--mount` to `-v`: given a missing host path, `-v` silently creates it (as root, on the host) while `--mount` returns an error. Add `readonly` (or `:ro` with `-v`) for everything the app only reads.

A bind mount hands the container a piece of the **host** filesystem with the host's ownership and permissions. Mounting `/`, `/etc`, `/boot`, `/proc`, `/sys`, `/var/lib/docker` or a user's home directory gives an attacker the host's configuration, keys or the ability to plant a file that the host later runs (a cron job, a systemd unit, an `authorized_keys` entry). NIST lists mounting sensitive host directories as an insecure runtime configuration for this reason.

## The Docker socket is root

`/var/run/docker.sock` is the Docker daemon's control API. The daemon runs as root and can start any container with any flags. Whoever can write to the socket can say "start a container that mounts `/` of the host", so access to the socket **is** root on the host:

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 164" role="img" aria-label="A container with the Docker socket mounted sends an API request to the Docker daemon, which runs as root on the host. The daemon starts a new privileged container that mounts the host root filesystem, so the first container effectively owns the host.">
    <defs><marker id="mf-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M143 60H251" marker-end="url(#mf-head)" />
    <path class="edge" d="M393 60H501" marker-end="url(#mf-head)" />
    <path class="edge" d="M600 82V118" marker-end="url(#mf-head)" />
    <text class="edge-label" x="197" y="46">API call</text>
    <text class="edge-label" x="447" y="46">to root</text>
    <text class="edge-label" x="680" y="104">mounts host /</text>
    <g class="node node--muted"><rect x="1" y="38" width="141" height="44" rx="8" /><text x="72" y="60">app container</text></g>
    <g class="node node--call"><rect x="253" y="38" width="140" height="44" rx="8" /><text x="323" y="60">docker.sock</text></g>
    <g class="node node--proc"><rect x="503" y="38" width="194" height="44" rx="8" /><text x="600" y="60">dockerd (root)</text></g>
    <g class="node node--call"><rect x="480" y="120" width="240" height="38" rx="8" /><text x="600" y="139">new container, host /</text></g>
  </svg>
  <figcaption>A mounted socket lets the container ask the root daemon to build a bigger container</figcaption>
</figure>

Mounting it for a harmless-looking task already works. On this machine, from a plain alpine container:

```
$ docker run --rm -v /var/run/docker.sock:/var/run/docker.sock alpine:3 sh -c \
    'apk add -q curl; curl -s --unix-socket /var/run/docker.sock http://localhost/containers/json'
[{"Id":"38293c38...","Names":[...
```

That listed every container on the host. A `POST` would have started or stopped them (we tried a harmless prune call). Two myths:

- **`:ro` does not help.** The read-only flag protects the socket *file*, not what you send through it. A `POST` over a `:ro` socket still worked.
- **The `docker` group is root.** Adding a user to it grants the same access as `sudo` without a password.

Tools that insist on the socket (CI runners, "Docker in Docker" dashboards, Traefik-style discovery) should instead use a **socket proxy** that allows only the API calls they need, a rootless daemon, a remote builder, or a daemonless builder (BuildKit, Kaniko or Buildah). If the socket must be reachable over the network, require TLS client certificates or SSH. Never expose the plain TCP port 2375.

## --privileged and --device

`--privileged` is not "a few more rights". It turns the box into a thin wrapper:

| It grants | Effect |
|---|---|
| every capability | `SYS_ADMIN`, `SYS_MODULE`, `SYS_PTRACE`, `NET_ADMIN` and the rest |
| all host devices in `/dev` | the container can mount the host's disks |
| no seccomp filter, no AppArmor profile | the syscall and LSM layers are off (SELinux label separation is relaxed too) |
| writable `/sys` and unmasked `/proc` paths | kernel interfaces such as cgroup release agents become reachable |

From there, "break out" means mounting the host's disk or loading a kernel module: a few commands, no exploit. **Do not run it to see.** The only normal uses are tools that really are system software (a Docker-in-Docker CI node on a disposable host, a node-level agent), and those belong on their own hosts (Hosts & operations section).

When a container needs hardware, grant that device and nothing else:

```
$ docker run --rm --device /dev/zero:/dev/mydev alpine:3 ls -l /dev/mydev
crw-rw-rw-    1 root     root        1,   5 Dec 22 08:15 /dev/mydev
```

Add `:r` (read only) or leave out `m` (no `mknod`) when you can, as in `--device /dev/sda:/dev/xvdc:r`. Never pass a host **block** device read-write: it is the host's disk. Prefer a specific capability (`--cap-add NET_ADMIN`) to `--privileged` when one is enough, and see Linux isolation for capabilities, seccomp and the LSMs.

## Other ways to share the host

| Flag | What the container shares with the host |
|---|---|
| `--pid=host` | the process table: sees, `ptrace`s and signals host processes |
| `--network=host` | the host's network stack: no isolation, can reach services bound to `127.0.0.1` |
| `--ipc=host` | shared memory segments |
| `--uts=host` | hostname |
| `--userns=host` | opts out of a configured user-namespace remap |

## Flag | what it grants | safe default

| Flag | What it grants | Safe default |
|---|---|---|
| `--user` | the UID and GID of the process | `--user 10001:10001`, never root, always both numbers |
| `--read-only` | makes the root filesystem read-only | on, with `--tmpfs` for scratch paths |
| `--tmpfs path:opts` | a memory-backed writable directory | `rw,noexec,nosuid,size=...` |
| `-v` / `--mount` bind | host files inside the container | none; if needed, one narrow path with `readonly` |
| `-v /var/run/docker.sock` | root on the host | never; use a socket proxy or a daemonless build |
| `--privileged` | all capabilities, all devices, no seccomp or AppArmor | never; add one capability or one device instead |
| `--device` | one host device node | only the device needed, read-only if possible |
| `--cap-add` / `--cap-drop` | Linux capabilities | `--cap-drop ALL`, add back one by one |
| `--network host` | the host's network stack | default bridge or a user-defined network |
| `--pid host` / `--ipc host` | host processes or shared memory | off |
| `--security-opt no-new-privileges` | blocks gaining privileges through `execve` | on |
| `--security-opt seccomp=unconfined` / `apparmor=unconfined` | removes a filter or profile | never |

You can audit a running container for these without trusting anyone's memory of how it was started:

```
$ docker inspect -f 'priv={% raw %}{{.HostConfig.Privileged}}{% endraw %} ro={% raw %}{{.HostConfig.ReadonlyRootfs}}{% endraw %} capdrop={% raw %}{{.HostConfig.CapDrop}}{% endraw %} secopt={% raw %}{{.HostConfig.SecurityOpt}}{% endraw %}' NAME
priv=false ro=true capdrop=[ALL] secopt=[no-new-privileges]
```

> **Note:** in Kubernetes the same dangers are `hostPath` volumes, `privileged: true`, `hostPID`, `hostNetwork` and a mounted container-runtime socket; they are blocked by Pod Security Admission, covered in the Pod security section.

> **Key idea:** every `run` flag that touches the host (a bind mount, a device, the Docker socket, `--privileged`, a shared namespace) is a hole in the box; start from read-only, non-root, no capabilities, and open only what the app can show it needs.
