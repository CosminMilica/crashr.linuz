---
title: "Updating"
order: 2
level: host-and-ops
summary: "Containers are never patched in place: rebuild the image and redeploy. Plus the layers people forget, the node OS, the kernel and the container runtime, and how to roll them without downtime."
topics: ["immutability", "rebuild", "kernel patching", "node rotation"]
takeaways:
  - "Three update streams: images, container runtime, and host OS plus kernel; forgetting one leaves a hole."
  - "Rebuild images with `docker build --pull --no-cache` and replace the container; never `apt upgrade` inside one."
  - "Kernel bugs like Dirty COW and Dirty Pipe work from inside containers, and the fix lives on the node."
  - "Update containerd or CRI-O, runc, CNI plugins and the kubelet together; `live-restore` keeps containers up during daemon restarts."
  - "Replace nodes by cordon and drain, and set a maximum node age such as 14 to 30 days."
---

## Three things to update

A container platform has three separate update streams, owned by different people. Forgetting any one leaves a hole.

| Layer | What changes | How it is updated |
|---|---|---|
| **Images** (app + base image + libraries) | your code and everything in the image | rebuild from a fresh base, push, redeploy |
| **Container runtime** (containerd, CRI-O, runc, Docker Engine) | the engine that starts containers | new package or new node image, then restart the runtime or replace the node |
| **Host OS and kernel** | kernel, libc, OpenSSL, systemd, agents | new node image or package update, then reboot (or livepatch) |

## Images: rebuild, do not patch

A running container is a copy of an image plus a thin writable layer. If you `apt upgrade` inside it, you changed one copy, the next restart throws the change away, and nobody can tell what the fleet really contains. Treat images and containers as **immutable**: to change anything, build a new image and replace the container. Mouat describes the same approach as the "golden image" model, which beats the VM habit of configuration management logging in to patch.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 154" role="img" aria-label="Update flow. A new CVE or a new base image triggers a rebuild of the base image, then a rebuild of every dependent image with no cache and a fresh pull, then a push to the registry, then a rolling redeploy on each host, then removal of the old images.">
    <defs><marker id="up-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="20" width="126" height="44" rx="8" /><text x="64" y="42">new CVE</text></g>
    <g class="node node--proc"><rect x="157" y="20" width="136" height="44" rx="8" /><text x="225" y="42">rebuild base</text></g>
    <g class="node node--proc"><rect x="323" y="20" width="156" height="44" rx="8" /><text x="401" y="42">rebuild apps</text></g>
    <g class="node node--proc"><rect x="509" y="20" width="106" height="44" rx="8" /><text x="562" y="42">push</text></g>
    <g class="node node--ok"><rect x="645" y="20" width="114" height="44" rx="8" /><text x="702" y="42">roll out</text></g>
    <path class="edge" d="M127 42H157" marker-end="url(#up-head)" />
    <path class="edge" d="M293 42H323" marker-end="url(#up-head)" />
    <path class="edge" d="M479 42H509" marker-end="url(#up-head)" />
    <path class="edge" d="M615 42H645" marker-end="url(#up-head)" />
    <text class="edge-label" x="401" y="96">--pull --no-cache</text>
    <text class="edge-label" x="702" y="96">clean up old</text>
    <path class="edge" d="M702 64V80" />
  </svg>
  <figcaption>The cycle is the same for every CVE: rebuild bottom-up, push, redeploy, clean up</figcaption>
</figure>

```
docker build --pull --no-cache -t registry.example/app:1.4.3 .
docker push registry.example/app:1.4.3
```

`--pull` makes the build fetch the newest base image; `--no-cache` forces package install steps to run again, otherwise a cached layer keeps the vulnerable version. Details on scanning, SBOMs and base-image hygiene are in the Images & registries section.

Practical rules:

- **Know what you run.** List images in use: `docker ps --format '{% raw %}{{.Image}}{% endraw %}' | sort -u`, or `kubectl get pods -A -o jsonpath='{..image}'` in Kubernetes. Label images with the Git commit and build date so you can map a CVE to an image.
- **Automate the nudge.** A bot such as Renovate or Dependabot opens a pull request when a base image or dependency changes; a scheduled CI job rebuilds even when nothing changed, so base-image fixes arrive weekly.
- **Prefer digests in production** and let the bot bump them, so a rebuild is a reviewed change and not a silent `latest` shift.
- **Roll with health checks.** Rolling updates, readiness checks and a rollback command are what make "redeploy everything" safe at 3 a.m. (A drain-and-stop procedure that needs downtime is not an update strategy.)
- **Delete the old image** from hosts and, where the registry supports it, from the registry, so nobody redeploys a vulnerable tag.

> **Note:** an image you did not build, such as a vendor's, is only as fresh as its maker's last rebuild. If the maker is slow, build your own from source, or pick a better-maintained base.

## The kernel is shared, so it is yours to patch

A kernel vulnerability reachable from inside a container is a host compromise. Dirty COW (CVE-2016-5195) and Dirty Pipe (CVE-2022-0847) both let an unprivileged local user write to files they should only read, and both work from within a container on a vulnerable kernel. A container image rebuild does nothing for them: **the fix lives in the node**.

- Apply the distribution's kernel updates on a schedule and faster for critical ones. A reboot is needed unless you use a **livepatch** service (kpatch, the Canonical or vendor livepatch services), which covers only some fixes.
- In a container OS you get a new image instead: the OS updates as one A/B image, the node reboots into it, and rolls back if it fails.
- Keep container-escape defences in place meanwhile (seccomp, no extra capabilities, user namespaces), as they close some of the kernel surface even before a patch lands.

## The runtime and its helpers

The runtime is code running as root on every node. runc had a container-escape bug in 2019 (CVE-2019-5736) that let a malicious container overwrite the host's runc binary. Fixes shipped in runc and the engines that embed it, so the cure was a runtime update. Keep a short list of what to upgrade together: containerd or CRI-O, runc or crun, the CNI plugins, and the node agent (kubelet in Kubernetes).

Docker Engine has **live restore** (`"live-restore": true` in `/etc/docker/daemon.json`): containers keep running while the daemon restarts, so daemon updates need not stop every workload. A runtime that changes under a running container still needs a restart of the container to take effect for it.

### Old advice that no longer applies

Mouat tells readers to subscribe to mailing lists, avoid the AUFS storage driver and rely on Docker Hub automated builds. Today: follow your vendor's security advisories (and the CVE feeds your scanner uses), use the `overlay2` driver (AUFS was never merged into the mainline kernel, and current Docker releases have dropped it), and run builds in your own CI.

## Rolling the whole fleet

For a pool of nodes the pattern is the same as for images: **replace, don't repair**.

1. Build a new node image (or select the vendor's new release).
2. Bring up new nodes, **cordon and drain** the old ones so workloads move with their disruption budgets respected, then remove them.
3. For long-lived nodes that must reboot in place, a controller such as kured coordinates reboots one node at a time after a patch sets the reboot-needed flag.
4. Set a **maximum node age** (for example, replace every node within 14 to 30 days). Old nodes are where drift and forgotten patches live. Cloud autoscalers and cluster tools support it.

The Kubernetes side (upgrading the control plane and kubelets) is in the Detection & operations section.

> **Key idea:** never patch a running container: rebuild the image bottom-up and roll it out, and treat the node OS, the kernel and the container runtime as separate things that also need a scheduled, automated, replace-and-reboot update path.
