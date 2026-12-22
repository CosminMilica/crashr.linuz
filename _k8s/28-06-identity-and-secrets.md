---
title: "Identity & secrets"
order: 6
level: windows
summary: "Security on Windows nodes: Secrets stored in clear text on disk, container users, runAsNonRoot, gMSA identities, HostProcess containers instead of privileged ones, and what Linux hardening is missing."
topics: ["windowsOptions", "runAsUserName", "gMSA", "HostProcess"]
takeaways:
  - "Windows has no SELinux, AppArmor, seccomp, capabilities or privileged mode; settings live in `securityContext.windowsOptions`."
  - "Secrets are written in clear text to the node disk, so lock down the folder with ACLs and turn on BitLocker."
  - "Set `runAsNonRoot` with `runAsUserName`; Server Core images default to `ContainerAdministrator` and are refused otherwise."
  - "gMSA gives a container an Active Directory identity with automatic password rotation, set through `gmsaCredentialSpecName`."
  - "HostProcess containers are the Windows form of privileged, require `hostNetwork: true`, and baseline Pod Security forbids them."
---

## What Windows nodes lack

The hardening described in [Security context]({{ site.baseurl }}{% link _ctr/11-03-security-context.md %}) is largely Linux machinery, and it does not exist on Windows nodes: SELinux, AppArmor, seccomp and POSIX capabilities cannot be set, and privileged containers are not available. What you have instead is a smaller set of Windows-specific settings. The block that holds them is `securityContext.windowsOptions`, next to `runAsNonRoot`.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>runAsNonRoot</code><small>no admin account</small></span>
    <span class="part part--2"><code>runAsUserName</code><small>which account</small></span>
    <span class="part part--3"><code>gmsaCredentialSpecName</code><small>Active Directory identity</small></span>
    <span class="part part--4"><code>hostProcess</code><small>run on the host</small></span>
  </div>
  <figcaption>The four security settings that matter on Windows; the first lives directly in <code>securityContext</code>, the other three in <code>securityContext.windowsOptions</code></figcaption>
</figure>

## Secrets are plain files

On Linux, the kubelet puts Secret data on a memory-backed filesystem (tmpfs). Windows has no equivalent here: Secret data is written **in clear text to the node's local disk**. As an operator, do both of these:

1. Lock down the folder where the Secrets are written with file ACLs.
2. Turn on volume encryption with BitLocker.

Also keep Secrets out of images and out of environment variables where you can, and give each Pod only the Secrets it mounts. (The Secrets API and its risks are covered in [Secret objects]({{ site.baseurl }}{% link _ctr/13-01-secret-objects.md %}).)

## Container users

Windows containers have two built-in accounts:

| Account | Roughly like | Default in |
|---|---|---|
| `ContainerAdministrator` | root | Server Core images |
| `ContainerUser` | an unprivileged user | Nano Server images |

You can add your own local users when you build the image. To run a container as a particular user, set `windowsOptions.runAsUserName`. It is the Windows counterpart of `runAsUser`, which is rejected on Windows. You can set it for the whole Pod or for one container, and the container's value wins.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: intranet-app
spec:
  os:
    name: windows
  nodeSelector:
    kubernetes.io/os: windows
    node.kubernetes.io/windows-build: "10.0.20348"
  securityContext:
    windowsOptions:
      runAsUserName: "ContainerUser"
  containers:
    - name: web
      image: mcr.microsoft.com/windows/servercore/iis:windowsservercore-ltsc2022
      ports:
        - containerPort: 80
```

`runAsNonRoot: true` is the cheap guard. It blocks any container that would run as `ContainerAdministrator`, whatever the image says. Because Server Core images default to that account, a Server Core image without `runAsUserName` is refused when `runAsNonRoot` is on.

## Active Directory identity: gMSA

A **Group Managed Service Account** (gMSA) is an Active Directory account with automatic password rotation, simpler service principal name handling and the ability to delegate management across servers. A Windows container configured with one reaches AD-protected resources (file shares, SQL Server with Windows authentication) with that identity, which a plain container cannot do: the SAM inside a container is private, and it cannot assume a host identity.

You name a credential spec in `windowsOptions.gmsaCredentialSpecName`. The credential spec itself is a separate cluster object, which an admission webhook (from the windows-gmsa project) resolves and inlines for you. The field `gmsaCredentialSpec` is where the webhook puts its contents; you do not write it yourself. Reaching Windows network shares with a gMSA under containerd has a known limitation that needs a kernel patch.

## HostProcess: the replacement for privileged

Some jobs must touch the node itself: a log agent, a storage or network driver, a node-level installer. On Linux you would reach for a privileged container. Windows has no such thing, but it has **HostProcess containers**, which run directly on the host, in the host's context, instead of inside a sandbox. The feature is stable.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: node-agent
spec:
  os:
    name: windows
  hostNetwork: true
  nodeSelector:
    kubernetes.io/os: windows
  securityContext:
    windowsOptions:
      hostProcess: true
      runAsUserName: "NT AUTHORITY\\SYSTEM"
  containers:
    - name: agent
      image: mcr.microsoft.com/windows/nanoserver:ltsc2022
      command: ["ping", "-t", "127.0.0.1"]
```

Rules for this mode:

- Every container in the Pod must have the same `hostProcess` value: no mix.
- `hostProcess: true` requires `hostNetwork: true`. This is the one place where host networking exists on Windows.
- A HostProcess container is as powerful as an administrator logged in to the node. Treat it as a privileged container: allow it only for trusted system workloads, and block it elsewhere with admission policy. Pod Security admission does it: the baseline level forbids `hostProcess` (see [Pod Security admission]({{ site.baseurl }}{% link _ctr/11-04-pod-security-admission.md %}) and the Pod security section of this course).

## Checklist for Windows Pods

| Do | Why |
|---|---|
| Set `spec.os.name: windows` on every Pod | enables the field checks and lets admission pick Windows rules |
| Set `runAsNonRoot` and a `runAsUserName` | do not run as `ContainerAdministrator` by accident |
| Encrypt node disks (BitLocker) and restrict the Secret folder | Secrets are plain files |
| Prefer gMSA over passwords in Secrets for AD access | no password to leak or rotate by hand |
| Forbid `hostProcess` outside trusted namespaces | it is the Windows form of privileged |
| Keep nodes patched | all containers share the host kernel |

> **Key idea:** with no SELinux, seccomp, capabilities or privileged mode on Windows, security comes from the account a container runs as (`runAsNonRoot`, `runAsUserName`, gMSA), from protecting Secret files on the node disk, and from tightly controlling HostProcess containers.
