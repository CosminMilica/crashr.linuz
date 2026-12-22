---
title: "Containers & images"
order: 2
level: virtualization
summary: "Processes in a box made of namespaces and cgroups: Docker and Podman, image layers, overlay filesystems, LXC and Kubernetes."
topics: ["docker", "podman", "namespaces", "overlayfs"]
takeaways:
  - "A container is ordinary host processes fenced in by namespaces (what they see) and cgroups (what they use); there is one kernel."
  - "An image is a read-only stack of layers, each `RUN` adds one, and a container adds one writable layer on top via overlayfs."
  - "The writable layer vanishes with the container, so keep important data in a volume or bind mount."
  - "Docker needs a root daemon, Podman is daemonless and rootless; LXC and Incus run whole systems, Kubernetes runs many."
  - "Limit with `--memory` and `--cpus`, use `--init` to reap zombies, pin tags, and check `docker system df` when disks fill."
---

## One kernel, many boxes

Long before containers, admins fenced in services they didn't trust:

| Old tool | What it restricts |
|---|---|
| `chroot` | the root directory: the process can't see files outside, for example, `/var/spool/my_service` (a "chroot jail") |
| resource limits (rlimits) | how much CPU time or how large files one process may use |

A **container** takes that idea all the way: a group of processes with a restricted view of the system and restricted resources. Two kernel features do most of the work:

- **namespaces** decide what the processes can **see**;
- **cgroups** decide how much they can **use** (see [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %})).

| Namespace | The container gets its own... |
|---|---|
| `pid` | process IDs, starting at 1; it can't see other processes |
| `mnt` | mounts and root filesystem |
| `net` | network interfaces, routes and firewall rules |
| `uts` | hostname |
| `ipc` | shared memory and message queues |
| `user` | user IDs: root inside can be an ordinary user outside |
| `cgroup` | view of the cgroup tree |

There is still **one kernel**. A container is not a small VM: its processes are normal host processes with a narrow view. They can, however, use the user space of a different distribution than the host. This is called **operating system-level virtualization**.

<figure class="flow flow--layers">
  <svg viewBox="0 0 760 230" role="img" aria-label="Two stacks side by side. Virtual machines: hardware, then a host kernel with a hypervisor, then one guest kernel per VM, then app A and app B, each with its libraries. Containers: hardware, then a single host kernel with namespaces and cgroups, then app A and app B with their libraries directly on top of it, with no guest kernels.">
    <text class="edge-label" x="190" y="14">Virtual machines</text>
    <text class="edge-label" x="570" y="14">Containers</text>
    <g class="node node--proc"><rect x="10" y="30" width="175" height="40" rx="8" /><text x="97" y="50">app A + libs</text></g>
    <g class="node node--proc"><rect x="195" y="30" width="175" height="40" rx="8" /><text x="282" y="50">app B + libs</text></g>
    <g class="node node--call"><rect x="10" y="80" width="175" height="40" rx="8" /><text x="97" y="100">guest kernel</text></g>
    <g class="node node--call"><rect x="195" y="80" width="175" height="40" rx="8" /><text x="282" y="100">guest kernel</text></g>
    <g class="node node--call"><rect x="10" y="130" width="360" height="40" rx="8" /><text x="190" y="150">host kernel + hypervisor</text></g>
    <g class="node node--muted"><rect x="10" y="180" width="360" height="40" rx="8" /><text x="190" y="200">hardware</text></g>
    <g class="node node--proc"><rect x="390" y="80" width="175" height="40" rx="8" /><text x="477" y="100">app A + libs</text></g>
    <g class="node node--proc"><rect x="575" y="80" width="175" height="40" rx="8" /><text x="662" y="100">app B + libs</text></g>
    <g class="node node--call"><rect x="390" y="130" width="360" height="40" rx="8" /><text x="570" y="150">host kernel: ns + cgroups</text></g>
    <g class="node node--muted"><rect x="390" y="180" width="360" height="40" rx="8" /><text x="570" y="200">hardware</text></g>
  </svg>
  <figcaption>Containers drop the guest kernels: one kernel, several fenced-off user spaces</figcaption>
</figure>

Setting up all those namespaces and cgroups by hand is tedious, so you use a tool. The rest of this module uses Docker, with a look at Podman, LXC and Kubernetes.

## Docker and Podman

| | Docker | Podman |
|---|---|---|
| architecture | a daemon (`dockerd`, with `containerd` below it) does the work; `docker` is a client | no daemon: `podman` starts containers itself |
| privileges | the daemon runs as root by default; a rootless mode exists | **rootless** by default: runs as your own user |
| commands | `docker ...` | the same options: `podman ...` (even `alias docker=podman` works) |
| images | OCI images, from Docker Hub or any registry | the same OCI images |

Rootless containers rely on the `user` namespace: root inside the container is mapped to your own UID on the host, and the other container UIDs to a range reserved for you in `/etc/subuid`.

> **Note:** to run `docker` without `sudo` you add yourself to the `docker` group. Anyone in that group can control the root daemon, so membership is as good as root access.

## Build an image

An **image** is a read-only template: a stack of filesystem layers plus settings such as the command to run. A **container** is a running (or stopped) instance of an image. Processes run in containers, never in images.

You almost always start from a prebuilt image. In a new, empty directory, create a file named `Dockerfile`:

```
FROM alpine:3.22
RUN apk add --no-cache bash
CMD ["/bin/bash"]
```

Then build it and give it the name `hlw_test`:

```
$ docker build -t hlw_test .
[+] Building 3.4s (6/6) FINISHED
 => [internal] load build definition from Dockerfile
 => [1/2] FROM docker.io/library/alpine:3.22@sha256:4bcff6...
 => [2/2] RUN apk add --no-cache bash
 => exporting to image
 => => naming to docker.io/library/hlw_test:latest
```

| Line | Runs when | Result |
|---|---|---|
| `FROM` | build | pulls the small Alpine image from the registry: the base layers |
| `RUN` | build | runs the command in a temporary container, saves the changed files as a **new layer**, deletes the container |
| `CMD` | container start | only a setting, no layer: what to run by default |

That is how `apk`, Alpine's package manager, runs on your Debian or Fedora host: it runs inside a temporary container made from the Alpine layer. The long hex strings in the output are content hashes; Docker tracks every layer and image by them.

## Run a container

```
$ docker run -it --rm hlw_test
bash-5.2# ps aux
PID   USER     TIME  COMMAND
    1 root      0:00 /bin/bash
    7 root      0:00 ps aux
bash-5.2# hostname
8c1f2e4d9a07
```

| Option | Meaning |
|---|---|
| `-i` | keep stdin open (interactive) |
| `-t` | give it a terminal |
| `--rm` | delete the container when it exits |

Without `-it`, bash has no terminal, exits at once, and so does the container.

Only two processes, and bash is PID 1. That is the `pid` namespace. From another terminal on the host, the same bash is just one more process with an ordinary PID:

```
$ ps -ef | grep '/bin/bash'
root     48211 48190  0 10:02 pts/0    00:00:00 /bin/bash
```

The hostname is the container ID: that is the `uts` namespace.

## Overlay filesystems

Look at the root mount inside the container:

```
bash-5.2# mount | head -1
overlay on / type overlay (rw,relatime,lowerdir=...,upperdir=...,workdir=...)
```

An **overlay filesystem** stacks directories on top of each other and shows them as one tree. Each image layer is one directory:

<figure class="flow flow--layers">
  <svg viewBox="0 0 760 270" role="img" aria-label="Two containers made from the same image. At the bottom, shared by both, are the read-only lower layers: the Alpine base from FROM and the bash layer from RUN. Above them each container has its own writable upper layer for its changes. At the top, each container sees the merged result as its root directory.">
    <rect class="band" x="0" y="10" width="760" height="60" rx="10" />
    <rect class="band" x="0" y="80" width="760" height="60" rx="10" />
    <rect class="band" x="0" y="150" width="760" height="110" rx="10" />
    <text class="band-label" x="16" y="40">merged</text>
    <text class="band-label" x="16" y="110">upperdir (rw)</text>
    <text class="band-label" x="16" y="205">lowerdir (ro)</text>
    <g class="node node--ok"><rect x="200" y="20" width="265" height="40" rx="8" /><text x="332" y="40">/ in container A</text></g>
    <g class="node node--ok"><rect x="480" y="20" width="265" height="40" rx="8" /><text x="612" y="40">/ in container B</text></g>
    <g class="node node--proc"><rect x="200" y="90" width="265" height="40" rx="8" /><text x="332" y="110">A's changes</text></g>
    <g class="node node--proc"><rect x="480" y="90" width="265" height="40" rx="8" /><text x="612" y="110">B's changes</text></g>
    <g class="node node--muted"><rect x="200" y="160" width="545" height="40" rx="8" /><text x="472" y="180">layer 2: RUN apk add bash</text></g>
    <g class="node node--muted"><rect x="200" y="210" width="545" height="40" rx="8" /><text x="472" y="230">layer 1: FROM alpine:3.22</text></g>
  </svg>
  <figcaption>Image layers are shared and read-only; each container writes only to its own thin top layer</figcaption>
</figure>

| Part | Role |
|---|---|
| `lowerdir` | the image layers, read-only, listed top first (the last one is the base) |
| `upperdir` | the container's own layer: every change lands here |
| `workdir` | scratch space the overlay driver needs; empty at mount time |
| merged view | what the container sees as `/` |

Changing a file from a lower layer copies it up into `upperdir` first ("copy on write"); deleting one leaves a marker there that hides it. Many containers from one image share the lower layers, so they cost little disk space.

> **Note:** the writable layer disappears with the container. Keep data that matters in a **volume** (`docker run -v mydata:/data ...`) or a bind mount of a host directory (`-v /srv/data:/data`).

Every `RUN` adds a layer, so chain related commands with `&&` in one `RUN`, and use multi-stage builds to leave build tools out of the final image. Rootless Podman also uses overlayfs (inside its user namespace on kernels 5.13 and later, or `fuse-overlayfs` on older ones).

## Networking

By default, Docker gives each container its own `net` namespace and connects it with a **bridge**:

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 140" role="img" aria-label="On the left, the container network namespace holds eth0 with address 172.17.0.2. A virtual ethernet pair links it to a veth interface in the host namespace, which is attached to the docker0 bridge at 172.17.0.1. From docker0, traffic goes through NAT to the host's eth0 and out to the network.">
    <defs><marker id="containers-net-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <rect class="band" x="0" y="30" width="205" height="100" rx="10" />
    <rect class="band" x="220" y="30" width="540" height="100" rx="10" />
    <text class="band-label" x="8" y="16">container netns</text>
    <text class="band-label" x="228" y="16">host netns</text>
    <path class="edge" d="M166 80H250" />
    <path class="edge" d="M350 80H384" />
    <path class="edge" d="M536 80H574" marker-end="url(#containers-net-head)" />
    <path class="edge" d="M646 80H674" marker-end="url(#containers-net-head)" />
    <text class="edge-label" x="208" y="72">veth pair</text>
    <g class="node node--proc"><rect x="16" y="52" width="150" height="56" rx="8" /><text x="91" y="70">eth0</text><text x="91" y="92">172.17.0.2</text></g>
    <g class="node node--muted"><rect x="250" y="60" width="100" height="40" rx="8" /><text x="300" y="80">veth1a2b</text></g>
    <g class="node node--muted"><rect x="386" y="52" width="150" height="56" rx="8" /><text x="461" y="70">docker0</text><text x="461" y="92">172.17.0.1</text></g>
    <g class="node node--call"><rect x="576" y="60" width="70" height="40" rx="8" /><text x="611" y="80">NAT</text></g>
    <g class="node node--ok"><rect x="676" y="60" width="76" height="40" rx="8" /><text x="714" y="80">eth0</text></g>
  </svg>
  <figcaption>A veth pair crosses the namespace border; NAT on the host lets the private subnet reach out</figcaption>
</figure>

| Piece | Role |
|---|---|
| `docker0` | a bridge on the host, on a private subnet (usually `172.17.0.0/16`) |
| **veth pair** | a virtual cable: one end is `eth0` inside the container, the other is `veth...` on the host |
| NAT | rewrites addresses so containers can reach the outside world |
| `-p 8080:80` | publishes container port 80 as port 8080 on the host |

Interfaces in different namespaces can share a name: the container's `eth0` is not the host's `eth0`. Private addresses and NAT are covered in the networking section.

> **Note:** if `172.17.x.x` is also used by your LAN or VPN, routes clash. Change Docker's subnet with `bip` or `default-address-pools` in `/etc/docker/daemon.json`.

Rootless Podman can't create veth interfaces on the host, so it uses a user-space network helper instead: `pasta` since Podman 5, `slirp4netns` before that.

## Managing containers

A container counts as **running** while its main process runs. When that process exits, the container is **stopped** but kept, writable layer and all, unless you used `--rm`.

```
$ docker ps
CONTAINER ID   IMAGE      COMMAND       CREATED       STATUS       PORTS   NAMES
bda6204cecf7   hlw_test   "/bin/bash"   2 hours ago   Up 2 hours           boring_lovelace
```

| Command | What it does |
|---|---|
| `docker ps -a` | all containers, stopped ones included |
| `docker exec -it NAME bash` | run another process in a running container |
| `docker logs NAME` | what the main process wrote to stdout and stderr |
| `docker rm NAME` | delete a stopped container |
| `docker images` | list images; old builds show up as `<none>` when you reuse a tag |
| `docker rmi IMAGE` | delete an image |
| `docker system df` | disk used by images, containers and volumes |
| `docker system prune` | remove stopped containers, unused networks and dangling images |

> **Note:** stopped containers and untagged images pile up quietly. If a disk fills up for no clear reason on a Docker host, check `docker system df` first.

### PID 1 and zombies

A parent must collect ("reap") each child's exit status, or the child stays a zombie (see [Processes]({{ site.baseurl }}{% link _modules/02-16-processes.md %})). On a normal system init does this for orphans (see [Meet init]({{ site.baseurl }}{% link _modules/06-01-meet-init.md %})). In a container, PID 1 is your app, which may not know how.

- Several processes in one container are fine, as long as someone reaps them.
- `docker run --init` puts a tiny init in front of your app as PID 1, to reap orphans and pass on signals.
- For several long-running services in one container, use a process manager such as `supervisord`.

### Limits with cgroups

Each container gets its own cgroup, so limits are one option away:

```
$ docker run -d --name web --memory 256m --cpus 0.5 --pids-limit 100 nginx
$ docker stats --no-stream web
```

On a cgroup v2 host with systemd, you find it under `/sys/fs/cgroup/system.slice/docker-<id>.scope/`.

## LXC and Incus

**LXC** is one of the oldest container toolkits (early Docker was built on it). It aims for **system containers**: a whole distribution with its own init, used much like a light VM.

| | Docker, Podman | LXC, Incus |
|---|---|---|
| container holds | one application | a full system with init and services |
| setup | download an image and run | more manual: networks, UID mappings |
| filesystem | overlay layers | a plain directory or volume by default |
| interface | CLI, REST API | C library (`liblxc`); Incus adds a CLI and REST API |

**LXD** was the friendlier manager on top of LXC. It is now a Canonical project, and the community continues it as **Incus**:

```
$ incus launch images:debian/12 web1
$ incus exec web1 -- bash
```

## Kubernetes

Running many containers across many machines needs a manager. Something has to track which machines can run containers, start and restart them, configure their startup and networking, and roll out new image versions without downtime. **Kubernetes** became the standard for this.

<figure class="flow" style="--w: 740px">
  <svg viewBox="0 0 740 80" role="img" aria-label="kubectl sends YAML to the control plane, which schedules work onto the kubelet on each node, which asks the container runtime containerd to run the containers.">
    <defs><marker id="containers-k8s-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M112 50H188" marker-end="url(#containers-k8s-head)" />
    <path class="edge" d="M352 50H418" marker-end="url(#containers-k8s-head)" />
    <path class="edge" d="M562 50H608" marker-end="url(#containers-k8s-head)" />
    <text class="edge-label" x="150" y="40">YAML</text>
    <text class="edge-label" x="385" y="40">schedule</text>
    <text class="edge-label" x="585" y="40">CRI</text>
    <g class="node node--proc"><rect x="2" y="30" width="110" height="40" rx="8" /><text x="57" y="50">kubectl</text></g>
    <g class="node node--call"><rect x="190" y="30" width="160" height="40" rx="8" /><text x="270" y="50">control plane</text></g>
    <g class="node node--muted"><rect x="420" y="30" width="140" height="40" rx="8" /><text x="490" y="50">kubelet</text></g>
    <g class="node node--ok"><rect x="610" y="30" width="128" height="40" rx="8" /><text x="674" y="50">containerd</text></g>
  </svg>
  <figcaption>You describe what you want; each node's kubelet makes its runtime do it</figcaption>
</figure>

| Part | Role |
|---|---|
| control plane | the server side: API server, scheduler, cluster state |
| node | a machine that runs containers, managed by its `kubelet` agent |
| container runtime | `containerd` or CRI-O, behind the Container Runtime Interface (CRI) |
| `kubectl` | the client; most of the work is writing its YAML configuration |

Images built with Docker run unchanged, because they are standard OCI images. Docker Engine itself is no longer a Kubernetes runtime: the shim for it was removed in Kubernetes 1.24. To try Kubernetes on one machine, use `minikube` or `kind`.

## Pitfalls

Containers don't remove the need for real machines: something, physical or virtual, still runs them, and someone (you, or a provider you pay) maintains it.

| Pitfall | What to do |
|---|---|
| images can get big: every container carries its own libraries | pick a small base image, use multi-stage builds |
| CPU, memory and disk are still shared | set limits; an overloaded host hurts every container |
| data in the writable layer is lost | use volumes or a database; send logs to a log service |
| the tooling is built for web servers | other kinds of services may fit awkwardly |
| careless builds hide the same old mistakes | understand every change you add to a Dockerfile |
| `latest` changes under you | pin a version (`alpine:3.22`) or even a digest |
| public images are someone else's code | prefer official images, scan them, rebuild often |

And a container won't make a slow app fast: if it takes a minute to start on a normal system, it takes a minute in a container too.

> **Deeper:** how the kernel does this, in Part II: [Per-process data]({{ site.baseurl }}{% link _modules/30-10-per-process.md %}).

> **Key idea:** a container is a group of ordinary processes that namespaces fence in and cgroups limit, running on the host's own kernel. Its root filesystem is a stack of shared read-only image layers with one writable layer on top.
