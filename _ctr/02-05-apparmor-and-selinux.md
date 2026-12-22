---
title: "AppArmor & SELinux"
order: 5
level: isolation
summary: "Mandatory access control for containers: Docker's default AppArmor profile, SELinux container types and per-container categories, the volume label flags, and what these layers stop that capabilities and seccomp do not."
topics: ["AppArmor", "SELinux", "MCS labels", "LSM"]
takeaways:
  - "MAC modules say no after the normal checks, so they limit what root in a container can touch even on exposed host files."
  - "AppArmor confines by path with the `docker-default` profile; SELinux uses labels, with type `container_t`."
  - "SELinux gives each container a unique category pair, which is what separates containers from each other."
  - "Use `:z` for a shared volume and `:Z` for a private one, never on `/`, `/home` or `/etc`; never `label=disable`."
  - "None of seccomp, capabilities or MAC stops a kernel bug in an allowed call; check `docker info` that a MAC layer exists."
---

## A second, independent no

Capabilities say which **powers** a process has. seccomp says which **system calls** it may use. Neither can say "this process may read `/var/lib/app` but not `/etc/shadow`", or "container A may not touch container B's files". That is **mandatory access control** (MAC), provided by a **Linux Security Module** (LSM): the kernel asks the module at every file, socket and process operation, after the normal permission check, and the module can only say no. The theory is in [DAC & MAC]({{ site.baseurl }}{% link _sec/06-03-dac-and-mac.md %}) and [MAC today]({{ site.baseurl }}{% link _sec/09-06-mac-today.md %}); this module is the container view.

Why it matters: root in a container often **passes** the DAC check on host files that are exposed to it (a bind mount, a leaked file descriptor, `/proc` entries). MAC is the layer that still says no, so it limits the damage of a kernel bug, a runtime bug or a misconfiguration.

| | AppArmor | SELinux |
|---|---|---|
| Model | per-program **profile**: paths, capabilities, network | **labels** on every process and object, plus a policy of which types may touch which |
| Default on | Ubuntu, Debian, SUSE | Fedora, RHEL and derivatives, Android |
| Container default | profile `docker-default`, generated and loaded by the daemon | type `container_t` plus a unique per-container category pair |
| Strength | easy to read and write | very fine-grained; isolates containers from each other by default |
| Cost | profiles tie to paths | labels need relabelling of volumes; complex to debug |

A host runs one of them as its main LSM. Check which, from inside a container or on the host:

```
$ cat /sys/kernel/security/lsm            # on the host, e.g. lockdown,yama,apparmor,bpf
$ docker info --format '{% raw %}{{.SecurityOptions}}{% endraw %}'
[name=apparmor name=seccomp,profile=builtin name=cgroupns]
```

If neither is listed, **there is no MAC layer** under your containers: some minimal and Docker Desktop kernels have none. Do not assume it.

## AppArmor

AppArmor confines a program by **path**. The Docker daemon generates a profile called `docker-default` from a template and applies it to every container unless told otherwise. In outline it:

- allows normal file access, network and the capabilities Docker grants;
- denies writing to most of `/proc/sys`, `/proc/sysrq-trigger` and `/sys`, reading `/proc/kcore`, and mounting (`deny mount`);
- denies `ptrace` of processes outside the container's profile.

```
$ docker run --rm alpine cat /proc/self/attr/current      # on an AppArmor host
docker-default (enforce)
$ docker run --rm --security-opt apparmor=unconfined ...  # turns it off: avoid
$ docker run --rm --security-opt apparmor=my-profile ...  # your own, already loaded
```

Writing a profile: start from the default, add what is allowed, and load it into the kernel on every node:

```
profile my-app flags=(attach_disconnected,mediate_deleted) {
  #include <abstractions/base>
  network inet tcp,
  capability net_bind_service,
  /app/** r,
  /data/** rw,
  deny /etc/** w,
}
```

```
$ sudo apparmor_parser -r -W my-app.profile
$ sudo aa-status | grep my-app
```

`aa-genprof`, `aa-logprof` and "complain" mode (log without blocking) help you build a profile from observed behaviour; denials are in the kernel log (`dmesg`, `journalctl -k`). In Kubernetes the profile is set in the pod's `securityContext.appArmorProfile` (`RuntimeDefault` or `Localhost`; before Kubernetes 1.30 it was an annotation) and the profile must be loaded on every node by you.

> **Note:** a container that runs as `--privileged` also runs **unconfined**: no AppArmor, no SELinux label restrictions, no seccomp. That is why privileged containers defeat the whole stack.

## SELinux

With SELinux, each process and file carries a **context**: user, role, **type** and level (see the anatomy of a context in [MAC today]({{ site.baseurl }}{% link _sec/09-06-mac-today.md %})). For containers two parts matter:

- the **type**: every container process is `container_t`, and policy lets `container_t` read and write only files labelled `container_file_t`. It cannot write to host files such as `/etc` or home directories, nor touch the container runtime's own files;
- the **MCS categories**: each container gets a unique pair such as `s0:c123,c456`. Its files get the same pair, and the kernel allows access only when the categories match. This is what separates **containers from each other**, though they all share the type.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 236" role="img" aria-label="Container A runs as type container_t with categories c1,c2. It can read and write its own volume labelled container_file_t with c1,c2. It is denied access to container B's files, which have categories c3,c4, and denied access to host files labelled etc_t, because the type does not allow it.">
    <defs><marker id="se-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M232 112H268V36H318" marker-end="url(#se-head)" />
    <path class="edge" d="M232 112H268V112H318" marker-end="url(#se-head)" />
    <path class="edge" d="M232 112H268V188H318" marker-end="url(#se-head)" />
    <text class="edge-label" x="380" y="10">allowed</text>
    <text class="edge-label" x="372" y="86">denied: other categories</text>
    <text class="edge-label" x="360" y="162">denied: wrong type</text>
    <g class="node node--proc"><rect x="1" y="80" width="230" height="64" rx="8" /><text x="116" y="100">container A</text><text x="116" y="124">container_t c1,c2</text></g>
    <g class="node node--ok"><rect x="320" y="18" width="438" height="36" rx="8" /><text x="539" y="36">A's volume: container_file_t c1,c2</text></g>
    <g class="node node--call"><rect x="320" y="94" width="438" height="36" rx="8" /><text x="539" y="112">B's volume: container_file_t c3,c4</text></g>
    <g class="node node--call"><rect x="320" y="170" width="438" height="36" rx="8" /><text x="539" y="188">host file: shadow_t (/etc/shadow)</text></g>
  </svg>
  <figcaption>SELinux checks the type and the categories: a compromised container stays inside its own labelled files</figcaption>
</figure>

On a SELinux host the daemon must be told to use it (`"selinux-enabled": true` in `daemon.json`); Podman and CRI-O use it by default on Fedora and RHEL. Inspect with `ps -eZ`, `ls -Z`, and `ausearch -m avc -ts recent` for denials.

### Volumes and the Z flag

A host directory that you bind-mount has the wrong label, so the container is denied. The `:z` and `:Z` suffixes ask the runtime to **relabel** it:

| Suffix | Label | Use for |
|---|---|---|
| `:z` | shared `container_file_t`, no categories | a directory several containers must share |
| `:Z` | private, this container's categories | a directory only this container may touch |

```
$ docker run -v /srv/app-data:/data:Z my-image
```

> **Note:** `:Z` rewrites labels **recursively on the host**. Never use it on `/`, `/home`, `/usr` or `/etc`: you will confuse the host's own policy and break the system. Mount a dedicated directory. If a container needs something SELinux forbids, the correct answer is a narrow policy, not `--security-opt label=disable`.

Other options: `--security-opt label=type:my_t` for a custom type, and `label=disable` (equivalent to unconfined). The pod field is `securityContext.seLinuxOptions`.

### What each layer stops

| Attack idea | seccomp | capabilities | LSM |
|---|---|---|---|
| call `mount` or load a module | yes (blocked call) | yes (needs `SYS_ADMIN`, `SYS_MODULE`) | yes (AppArmor `deny mount`) |
| write to `/proc/sys` or `/sys` | no (it is a file write) | partly | yes |
| read a host file the container can see through a leaked mount | no | `DAC_OVERRIDE` bypasses permissions | yes, label or path mismatch |
| read another container's volume | no | no | yes, with SELinux categories |
| exploit a kernel bug in an allowed call | no | no | no |

The last row is the honest limit: none of these layers fixes a bug in an allowed system call. For that, patch the kernel (see the last module) or put a stronger boundary under the container (Runtimes & sandboxes section).

> **Key idea:** keep a MAC layer on. AppArmor `docker-default` or SELinux `container_t` with its per-container categories stop file and object access that capabilities and seccomp ignore, and they keep a hijacked container away from the host and its neighbours. `--privileged`, `apparmor=unconfined` and `label=disable` switch it off.
