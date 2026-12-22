---
title: "Resource limits"
order: 2
level: isolation
summary: "cgroup v2 limits as a denial-of-service defence: memory, CPU, PIDs, ulimits and restart policies, with the Docker flags and the files they set."
topics: ["cgroup v2", "memory.max", "pids.max", "ulimit"]
takeaways:
  - "Containers have no limits by default; one leak or fork bomb can starve the host and trigger a random OOM kill."
  - "Set `--memory` with `--memory-swap` equal to it, `--pids-limit` on everything, and `--cpus` for untrusted code."
  - "Memory kills (exit 137), PIDs refuse to fork, CPU only throttles; exit 137 in a restart loop means limit too small or a leak."
  - "`--cpu-shares` and `--memory-reservation` only matter under contention, so they never stop a runaway on an idle host."
  - "Prefer `--restart=on-failure:5` over `always`; cgroups do not cap disk space or network bandwidth."
---

## Why limits are a security control

By default a container has **no limit** at all. One container that leaks memory, forks without end or spins on the CPU can starve every other container on the host, and the kernel's out-of-memory killer may then pick a victim at random, perhaps your database. Whether it is a bug or an attacker who found a code-execution flaw, the result is a denial of service. Limits turn it into a failure of one container only.

**cgroups** (control groups) are the kernel feature that does this: processes are put in a group, and the kernel counts and caps what the group uses. [cgroups]({{ site.baseurl }}{% link _modules/08-06-cgroups.md %}) explains the mechanism and [Container limits]({{ site.baseurl }}{% link _perf/11-05-container-limits.md %}) covers tuning for performance. Here we look at the security side.

## From flag to file

Every modern distribution, Docker and Kubernetes use **cgroup v2** (one unified tree). Each Docker flag becomes a line in a file under `/sys/fs/cgroup/`. Inside a container you see its own group as the root, thanks to the `cgroup` namespace:

```
$ docker run --rm --memory 64m --memory-swap 64m --cpus 0.5 --pids-limit 20 alpine \
    sh -c 'cd /sys/fs/cgroup; cat memory.max memory.swap.max cpu.max pids.max'
67108864
0
50000 100000
20
```

| Docker flag | cgroup v2 file | Effect | Safe default |
|---|---|---|---|
| `--memory 256m` | `memory.max` | hard cap: over it, the kernel OOM-kills a process in the group | always set it, a bit above the measured peak |
| `--memory-swap 256m` | `memory.swap.max` | **total** of memory plus swap; equal to `--memory` means no swap (the file shows `0`) | same value as `--memory`: swapping hides leaks and slows the host |
| `--memory-reservation` | `memory.low` | soft protection under pressure, not a limit | optional |
| `--cpus 0.5` | `cpu.max` (`50000 100000`) | at most 50 000 microseconds of CPU in every 100 000: **throttled**, never killed | set for untrusted or batch workloads |
| `--cpu-shares 512` | `cpu.weight` | relative weight when CPUs are contended; no cap when the host is idle | use for fairness, not for security |
| `--pids-limit 200` | `pids.max` | max number of tasks (processes and threads) | always set it: stops fork bombs |
| `--device-write-bps` etc. | `io.max` | disk bandwidth or IOPS cap per device | set for noisy workloads |

The difference between a cap and a share matters. `--cpus` and `--memory` are **ceilings**. `--cpu-shares` and `--memory-reservation` only matter when there is competition, so they never stop a single runaway container on an idle host.

<figure class="flow" style="--w: 760px">
  <svg viewBox="0 0 760 250" role="img" aria-label="A container process hits one of three limits. Over memory.max: the kernel OOM-kills a process and the container exits with status 137. Over pids.max: fork fails with 'Resource temporarily unavailable', so a fork bomb stops. Over cpu.max: the group is throttled and runs slower, but nothing is killed.">
    <defs><marker id="rlim-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M190 110H258" />
    <path class="edge" d="M258 40V190" />
    <path class="edge" d="M258 40H290" marker-end="url(#rlim-head)" />
    <path class="edge" d="M258 110H290" marker-end="url(#rlim-head)" />
    <path class="edge" d="M258 190H290" marker-end="url(#rlim-head)" />
    <path class="edge" d="M500 40H548" marker-end="url(#rlim-head)" />
    <path class="edge" d="M500 110H548" marker-end="url(#rlim-head)" />
    <path class="edge" d="M500 190H548" marker-end="url(#rlim-head)" />
    <g class="node node--proc"><rect x="10" y="85" width="180" height="50" rx="8" /><text x="100" y="110">container</text></g>
    <g class="node node--call"><rect x="292" y="18" width="208" height="44" rx="8" /><text x="396" y="40">memory.max hit</text></g>
    <g class="node node--call"><rect x="292" y="88" width="208" height="44" rx="8" /><text x="396" y="110">pids.max hit</text></g>
    <g class="node node--call"><rect x="292" y="168" width="208" height="44" rx="8" /><text x="396" y="190">cpu.max hit</text></g>
    <g class="node node--muted"><rect x="550" y="18" width="200" height="44" rx="8" /><text x="650" y="40">OOM kill, exit 137</text></g>
    <g class="node node--muted"><rect x="550" y="88" width="200" height="44" rx="8" /><text x="650" y="110">fork fails (EAGAIN)</text></g>
    <g class="node node--muted"><rect x="550" y="168" width="200" height="44" rx="8" /><text x="650" y="190">throttled, slower</text></g>
  </svg>
  <figcaption>Each cgroup limit has its own failure mode: memory kills, pids refuses, CPU only slows</figcaption>
</figure>

You can watch each one fire:

```
$ docker run --rm --memory 20m --memory-swap 20m alpine sh -c 'head -c 100m /dev/zero | tail > /dev/null'; echo "exit $?"
exit 137                                   # 128 + SIGKILL(9): OOM-killed

$ docker run --rm --pids-limit 20 alpine sh -c 'for i in $(seq 40); do sleep 5 & done'
sh: can't fork: Resource temporarily unavailable
```

Exit code **137** in a restart loop is the classic sign of a container whose memory limit is too small, or that leaks. `docker inspect -f '{% raw %}{{.State.OOMKilled}}{% endraw %}' NAME` confirms it.

> **Note:** a limit with no matching monitoring only moves the problem. Alert on OOM kills and CPU throttling (`cpu.stat` shows `nr_throttled`) so a limit set too tight is found before users find it.

## ulimits and restarts

**ulimits** are the older per-process limits (`setrlimit`), set with `--ulimit name=soft:hard`:

```
$ docker run --rm --ulimit nofile=1024:2048 alpine sh -c 'ulimit -Sn; ulimit -Hn'
1024
2048
```

| ulimit | Use | Caveat |
|---|---|---|
| `nofile` | cap open file descriptors: stops descriptor exhaustion | the default inherited from the daemon is often very high; a modest value is safer |
| `cpu` | CPU seconds, then `SIGXCPU` and `SIGKILL`: useful for jobs that run user-supplied code | counts per process, not per container |
| `nproc` | cap processes | counted **per user ID across the whole host**, not per container, so two containers running UID 1000 share one budget; prefer `--pids-limit` |
| `core` | `--ulimit core=0` | stops core dumps that may contain secrets |

**Restart policies** are a DoS knob too. `--restart=always` brings back a crashing container forever, which wastes CPU and can hide an attack that crashes your service on purpose. Prefer `--restart=on-failure:5`; Docker adds a growing delay between attempts, and after the limit it stays down:

```
$ docker run -d --name flaky --restart=on-failure:3 alpine false
$ docker inspect -f '{% raw %}{{.RestartCount}} {{.State.Status}}{% endraw %}' flaky
3 exited
```

## What cgroups do not limit

- **Disk space.** Writes to the container layer, logs and volumes can fill the host disk. Use volumes on their own filesystem or quota, rotate logs (`--log-opt max-size=10m --log-opt max-file=3` for the default `json-file` driver), and in Kubernetes set `ephemeral-storage` limits.
- **Shared kernel tables.** Open files system-wide, inotify watches, connection tracking, and the PID space of the host itself are only partly accounted. `pids.max` on every container is what protects the host's PID space.
- **Network bandwidth.** cgroup v2 has no network controller; use traffic shaping or the CNI plugin's bandwidth feature.
- **Kernel memory pressure outside the group**: the cache and some kernel objects charged elsewhere. Do not read a limit as a perfect wall.

In Kubernetes, the same files are set from the pod spec (`resources.requests` and `limits`; the kubelet's `podPidsLimit` for PIDs). Quotas, LimitRange and resource attacks are in the Detection & operations section.

> **Key idea:** with no limits, one compromised or buggy container can take the whole host down. Set `--memory` (and swap equal to it), `--pids-limit` and, for untrusted code, `--cpus` on everything, and know the failure mode of each: memory kills, PIDs refuse, CPU throttles.
