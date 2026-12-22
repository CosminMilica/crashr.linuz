---
title: "Kernel layers"
order: 4
level: pod-security
summary: "The Linux features a pod can switch on: non-root, capabilities, seccomp, AppArmor, SELinux. How to choose between them, what privileged mode switches off, and the seccomp options in v1.38."
topics: ["seccomp", "AppArmor", "SELinux", "privileged"]
takeaways:
  - "The kernel is shared, so each Kubernetes setting is one more layer on top of the others, not an alternative."
  - "Always run non-root, drop `ALL` capabilities, set `allowPrivilegeEscalation: false` and use the `RuntimeDefault` seccomp profile."
  - "The kubelet's `seccompDefault: true` covers images and charts you cannot edit, but only restricted needs the field in the spec."
  - "AppArmor and SELinux need a node OS that has them, so verify on a real node rather than trusting the setting."
  - "`privileged: true` turns off capabilities, seccomp, AppArmor and SELinux in one line; use a specific capability instead."
---

## Layers, not alternatives

Containers share the node's kernel. Kubernetes cannot change that, but it can pass settings to the container runtime so the kernel is harder to abuse from inside a container. Each setting is a layer, and the layers add up.

The kernel features themselves are covered in the Container & Kubernetes Security course: [capabilities and root]({{ site.baseurl }}{% link _ctr/02-03-capabilities-and-root.md %}), [seccomp]({{ site.baseurl }}{% link _ctr/02-04-seccomp.md %}) and [AppArmor and SELinux]({{ site.baseurl }}{% link _ctr/02-05-apparmor-and-selinux.md %}). This module is about how Kubernetes exposes them and which ones to bother with.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">1. Not root</span><span class="stack-mode">always</span></div>
    <ul><li><code>runAsNonRoot</code>, <code>runAsUser</code>, <code>runAsGroup</code></li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">2. Fewer privileges</span><span class="stack-mode">always</span></div>
    <ul><li><code>capabilities.drop: ["ALL"]</code>, <code>allowPrivilegeEscalation: false</code></li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">3. Fewer system calls</span><span class="stack-mode">default profile</span></div>
    <ul><li><code>seccompProfile: RuntimeDefault</code></li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">4. Mandatory access control</span><span class="stack-mode">if the node has it</span></div>
    <ul><li><code>appArmorProfile</code> or <code>seLinuxOptions</code></li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">5. A separate kernel or user</span><span class="stack-mode">when the risk is high</span></div>
    <ul><li>user namespaces, sandboxed RuntimeClass</li></ul>
  </div>
  <figcaption>Work from the top down: the first two layers cost almost nothing, the last two cost operations or performance</figcaption>
</figure>

A user or group set in the pod manifest takes precedence over the one the image declares, which matters for images you do not own. Make sure the user you pick can read the files the application needs, or you trade a security problem for a crash.

## Choosing

| Layer | Switch it on when | Watch out for |
|---|---|---|
| Non-root | always; it is a restricted-level requirement | file ownership in the image and on volumes (`fsGroup` helps with volumes) |
| Capabilities, escalation | always: drop `ALL`, add back only what a failure proves you need | `allowPrivilegeEscalation: false` also stops a user from loading a looser seccomp profile |
| seccomp | always, with the runtime's default profile | a custom profile can break on an application update, and attackers can still use the calls you allow |
| AppArmor | the node OS has it (Ubuntu-style distributions) and you want per-program file and network limits | profiles are per node; the runtime's default profile is applied on hosts that support it |
| SELinux | the node OS has it (Red Hat-style distributions) | policies are label-based, not path-based; baseline refuses custom user, role and unusual types |
| Sandbox or user namespace | untrusted code, or a service that must start as root | memory and CPU cost; some hardware, such as GPUs, may not work in a sandbox |

The checks need a node operating system that has the feature enabled. A setting for a feature the node lacks is not the same as the feature working: verify on a real node.

## seccomp in practice

A pod can ask for the container runtime's default profile, one stored on the node, or (alpha) one pulled from a registry:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: seccomp-demo
spec:
  securityContext:
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: app
      image: busybox:1.37
      command: ["sleep", "3600"]
      securityContext:
        appArmorProfile:
          type: RuntimeDefault
```

| `seccompProfile.type` | Meaning |
|---|---|
| `RuntimeDefault` | the runtime's own default profile: the recommended choice |
| `Localhost` | a JSON file on the node, named in `localhostProfile` (a path relative to the kubelet's seccomp directory) |
| `Unconfined` | no filtering; baseline refuses it explicitly |
| `OCI` | a profile pulled from an OCI registry (alpha in v1.38, behind the `SecurityProfileOCI` feature gate, off by default) |

Not setting a profile at all runs the container unfiltered, unless the kubelet turns the default on for the node. The kubelet setting `seccompDefault: true` makes `RuntimeDefault` the profile for every workload that does not name one, which protects images and Helm charts you cannot edit. Only restricted requires the field to be present in the spec, so default it on the node and write it in the manifest too.

With `type: OCI`, `oci.ref` must name a registry and be pinned by a digest (tags are refused). The runtime merges the pulled profile with a base profile, and a call is allowed only if both allow it, so a registry profile can only tighten the base. Do not turn the gate on until every kubelet in the cluster is v1.38 or newer: an older kubelet does not know `OCI` and runs the container with no profile. The baseline and restricted standards refuse `OCI` while it is alpha.

Writing custom profiles for many applications is hard to keep up. The Kubernetes project points to the default profile first, and to a sandbox if you need more.

## Privileged mode switches the layers off

`privileged: true` on a container gives it every capability, an unconfined seccomp profile, no AppArmor profile and the `unconfined_t` SELinux domain. It undoes layers 2 to 4 in one line. Use a specific capability instead; keep privileged for the rare container that must manage the network stack or a device, and keep it out of any namespace that enforces baseline.

## A note on memory-backed volumes

Secret volumes, and `emptyDir` volumes with `medium: Memory`, live in tmpfs. If the node has swap, that memory can reach the disk. Linux has supported a `noswap` mount option for tmpfs since kernel 6.3, so on nodes with swap prefer that kernel or a backport.

> **Key idea:** Start every pod with non-root, dropped capabilities, no privilege escalation and the `RuntimeDefault` seccomp profile; add AppArmor or SELinux where the node supports it. Treat `privileged: true` as the switch that turns all of that off.
