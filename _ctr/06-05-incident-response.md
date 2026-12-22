---
title: "Incident response"
order: 5
level: host-and-ops
summary: "When a container is compromised: decide whether the host is in play, cut it off without killing it, preserve evidence with docker diff, export and checkpoint, then replace it with a clean redeploy."
topics: ["forensics", "docker diff", "CRIU", "evidence"]
takeaways:
  - "Keep the evidence before you kill the container; short lives make memory, files and processes vanish."
  - "First ask whether it got out: privileged, `docker.sock`, host mounts or unpatched CVEs mean treat the node as compromised."
  - "Isolate without destroying: `docker network disconnect`, `docker pause`, relabel the pod and `kubectl cordon` the node."
  - "Capture most volatile first: processes, network, `docker diff`, `docker export`, logs, volumes, then a CRIU checkpoint."
  - "Examine from outside, then replace with a clean container and fix the cause; never return a compromised container to service."
---

## The container twist

Containers help incident response in one way and hurt it in another:

- **Help:** the image says what the container *should* contain, so anything different stands out. A web server container that suddenly runs a mail relay was not built that way.
- **Hurt:** containers are short-lived and automation replaces them. A crashed or evicted container's file system, its memory and its process list can be gone in seconds, with the evidence. So **the rule is: keep the evidence before you kill the container.**

The general method is the same as for any host: [Intrusion detection]({{ site.baseurl }}{% link _sec/21-07-intrusion-detection.md %}) describes how you find out, [Digital evidence]({{ site.baseurl }}{% link _sec/26-07-forensics.md %}) why chain of custody matters, and [Vulnerability cycle]({{ site.baseurl }}{% link _sec/27-07-vulnerability-cycle.md %}) the parts of an incident plan. This module adds what is specific to containers.

## The first question: did it get out?

Everything depends on whether the attacker stayed in the container or reached the host.

| Sign | Suggests |
|---|---|
| the container ran `--privileged`, with `docker.sock`, host PID, or host mounts | assume the host is compromised |
| a kernel or runtime CVE affecting your nodes was published and the node is not patched | assume the host is compromised |
| the host shows unexpected processes, new users, SSH keys, `cron` entries or kernel modules | the host is compromised |
| a locked-down container (non-root, no capabilities, read-only) with a clean host | probably contained, but verify |

If a breakout is likely, the **node** is the unit to replace, not only the container: wipe it and rebuild from a clean image, and rotate every secret the node or its containers could read. If the attack stayed inside, replace the container. Mouat's rule still holds: a compromised container is **never returned to service**. If it holds data you need, copy the data out and run a clean replacement.

## The sequence

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 200" role="img" aria-label="Incident response flow for a compromised container: detect, then isolate the network and pause the container, then capture evidence (docker diff, logs, export, commit, checkpoint, memory), then kill and replace with a clean redeploy, then analyse the evidence, find the root cause and fix the image or policy. A dashed arrow warns not to stop the container before capture.">
    <defs><marker id="ir-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="30" width="116" height="44" rx="8" /><text x="59" y="52">detect</text></g>
    <g class="node node--proc"><rect x="147" y="30" width="136" height="44" rx="8" /><text x="215" y="52">isolate</text></g>
    <g class="node node--proc"><rect x="313" y="30" width="136" height="44" rx="8" /><text x="381" y="52">capture</text></g>
    <g class="node node--ok"><rect x="479" y="30" width="136" height="44" rx="8" /><text x="547" y="52">replace</text></g>
    <g class="node node--muted"><rect x="645" y="30" width="114" height="44" rx="8" /><text x="702" y="52">analyse</text></g>
    <path class="edge" d="M117 52H147" marker-end="url(#ir-head)" />
    <path class="edge" d="M283 52H313" marker-end="url(#ir-head)" />
    <path class="edge" d="M449 52H479" marker-end="url(#ir-head)" />
    <path class="edge" d="M615 52H645" marker-end="url(#ir-head)" />
    <text class="edge-label" x="215" y="100">cut net, pause</text>
    <text class="edge-label" x="381" y="100">diff, logs, export</text>
    <text class="edge-label" x="547" y="100">clean redeploy</text>
    <text class="edge-label" x="702" y="100">find cause</text>
    <path class="edge" d="M59 74V140H479" stroke-dasharray="6 5" marker-end="url(#ir-head)" />
    <text class="edge-label" x="270" y="164">killing it before capture destroys the evidence</text>
  </svg>
  <figcaption>The dashed shortcut is the mistake: delete first, ask questions later</figcaption>
</figure>

### 1. Isolate without destroying

You want the attacker cut off but the container's state intact.

```
docker network disconnect bridge NAME     # cut its network
docker pause NAME                         # freeze all its processes
```

`docker pause` uses the cgroup freezer: processes stop but memory and files stay. Take the container out of load balancers too. In Kubernetes, change the pod's labels so its Service and ReplicaSet no longer select it (the ReplicaSet starts a clean replacement, and the suspect pod stays alive), and add a NetworkPolicy that denies its traffic. Cordon the node so nothing new lands on it: `kubectl cordon NODE`.

> **Note:** pausing freezes the attacker's tools but changes timing, and a malicious process may react to a frozen clock or a cut network (a dead-man switch that wipes files). If you suspect that, capture memory first.

### 2. Capture, most volatile first

Order of volatility: memory and process state, then network, then disk, then logs.

| Evidence | Command | Notes |
|---|---|---|
| **Processes** | `docker top NAME`, then on the host `ps -ef --forest` | container PIDs are different from host PIDs (see [Watching containers]({{ site.baseurl }}{% link _perf/11-06-watching-containers.md %})) |
| **Network** | `nsenter -t PID -n ss -tunap` | runs the host's `ss` inside the container's network namespace, so the container needs no tools; `PID` is from `docker inspect -f '{% raw %}{{.State.Pid}}{% endraw %}' NAME` |
| **Changed files** | `docker diff NAME` | A/C/D list against the image, the fastest way to see what the attacker touched |
| **Full file system** | `docker export NAME > NAME.tar` | the container's whole file system as a tarball, volumes not included |
| **Snapshot as an image** | `docker commit NAME evidence/NAME:case1` | the writable layer as an image you can inspect or run in a lab; `docker commit` pauses the container by default |
| **Logs** | `docker logs --timestamps NAME > NAME.log` | and `docker inspect NAME > NAME.json` for the exact config (mounts, caps, env) |
| **Volumes** | copy the mounted directories | not part of diff, export or commit |
| **Memory and running state** | CRIU checkpoint (below) or host memory capture | the only way to keep what was in RAM |

Hash every artefact (`sha256sum`), write down who collected it and when, and store it read-only off the host. That is chain of custody, as in [Digital evidence]({{ site.baseurl }}{% link _sec/26-07-forensics.md %}).

### Checkpointing with CRIU

**CRIU** (Checkpoint/Restore In Userspace) dumps a running process tree, including memory, open files and sockets, to files that can be restored later, on the same or another machine. For forensics that means you can freeze a compromised container, save its state, and examine or even re-run it in an isolated lab.

- **Podman:** `podman container checkpoint --export=case1.tar.gz NAME` and `podman container restore --import=case1.tar.gz`.
- **Docker:** `docker checkpoint create NAME cp1` works only with CRIU installed and the daemon's experimental mode on; it keeps the container's state in the checkpoint directory.
- **Kubernetes:** the kubelet has a checkpoint API (the `ContainerCheckpoint` feature, beta and on by default in recent releases) that asks the runtime (CRI-O or containerd) to checkpoint a container; the archive lands on the node.

Caveats: the container, kernel and CRIU must support each other (some sockets, devices and namespaces do not checkpoint), a checkpoint archive contains **all of the container's secrets in clear**, so protect it, and tools that inspect it are still niche. If checkpointing fails, fall back to a memory capture of the host with a tool such as LiME or AVML, then analyse it offline (Volatility works on Linux dumps).

### 3. Examine from outside

Do not run tools inside the suspect container: it may lie to you, and a shell adds your own changes. Work from the host or from the exported copy.

- Offline: unpack the export, or run the committed image in a sandbox with networking off and `--entrypoint sh`.
- Live: `nsenter` into its namespaces from the host, with host binaries. In Kubernetes, `kubectl debug` attaches an **ephemeral container** with tools next to the target without restarting it.
- With the overlay2 storage driver the container's writable layer is a directory on the host (see `docker inspect` under `GraphDriver`); newer setups that use the containerd image store lay files out differently, so rely on `export` and `diff` as the portable method.

### 4. Replace, then fix the cause

Kill the container and start a clean one from a known-good image, **after** capturing. Then close the gap, otherwise the replacement is compromised the same way in an hour:

- patch or rebuild the vulnerable image, and rotate every credential the container could read
- remove what the attacker used: a capability, a mount, a missing network policy
- add the detection that would have caught it sooner (see [Auditing & detection]({{ site.baseurl }}{% link _ctr/06-04-auditing-and-detection.md %}))

If one bad image runs in hundreds of containers, the response is to **rebuild and redeploy it fleet-wide**, a process to rehearse beforehand, because it involves different teams from classic patching.

## Prepare before you need it

NIST adds the organisational points: know who owns each container, bring the container team into the incident plan, store logs where they survive the container, and write the procedures down. Practise a drill: "this pod is mining coins, go". The first time you run `docker export` should not be at 3 a.m.

> **Key idea:** isolate, then capture (`docker diff`, logs, export, checkpoint) before you kill anything, treat the host as compromised if a breakout is plausible, and always replace a compromised container with a clean one instead of repairing it.
