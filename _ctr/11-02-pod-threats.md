---
title: "Pod threats"
order: 2
level: pod-security
summary: "The pod settings that hand the node to a container: privileged, host namespaces, hostPath, extra capabilities. What each one allows, and how to check a running pod."
topics: ["privileged", "hostPath", "hostPID", "container escape"]
takeaways:
  - "An attacker first gets code in one container, then tries to reach the node, its credentials, other pods or the cloud account."
  - "`privileged`, `hostPID`, `hostNetwork`, `hostIPC`, `hostPath` and extra capabilities each remove one wall."
  - "A privileged pod with `hostPID` reaches a node shell with `nsenter --target 1`."
  - "Anyone who can create pods can set these fields, so RBAC alone is not enough and admission must follow."
  - "Defaults are not hardened: root user, `allowPrivilegeEscalation` true, no seccomp, token mounted."
---

## The attacker's route

A pod is attacked in two steps. First the attacker gets code running in a container: a flaw in your application, a malicious dependency or image, or a stolen credential that lets them create a pod. Second they try to turn that foothold into something bigger: the node, the node's credentials, other pods, the cloud account behind the node.

<figure class="flow" style="--w: 688px">
  <svg viewBox="-2 -2 688 190" role="img" aria-label="An attack flow in two rows. Top row: remote code execution in an app, then a risky pod spec such as privileged or hostPath, then root on the node. Bottom row, right to left: from the node the attacker steals the kubelet credentials, then reads the secrets and service-account tokens of every pod on that node, then moves into the rest of the cluster.">
    <defs><marker id="pt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 42H221" marker-end="url(#pt-head)" />
    <path class="edge" d="M431 42H521" marker-end="url(#pt-head)" />
    <path class="edge" d="M601 64V120" marker-end="url(#pt-head)" />
    <path class="edge" d="M521 142H431" marker-end="url(#pt-head)" />
    <path class="edge" d="M221 142H141" marker-end="url(#pt-head)" />
    <text class="edge-label" x="181" y="30">has</text>
    <text class="edge-label" x="476" y="30">escape</text>
    <g class="node node--proc"><rect x="1" y="20" width="140" height="44" rx="8" /><text x="71" y="42">app RCE</text></g>
    <g class="node node--call"><rect x="221" y="20" width="210" height="44" rx="8" /><text x="326" y="42">risky pod spec</text></g>
    <g class="node node--call"><rect x="521" y="20" width="160" height="44" rx="8" /><text x="601" y="42">node root</text></g>
    <g class="node node--call"><rect x="521" y="120" width="160" height="44" rx="8" /><text x="601" y="142">kubelet creds</text></g>
    <g class="node node--muted"><rect x="221" y="120" width="210" height="44" rx="8" /><text x="326" y="142">pod secrets, tokens</text></g>
    <g class="node node--muted"><rect x="1" y="120" width="140" height="44" rx="8" /><text x="71" y="142">cluster</text></g>
  </svg>
  <figcaption>The pod spec decides whether step two is hard or one command</figcaption>
</figure>

The threat actors for a pod are the ones in the Threat modelling section: an attacker on the network, a malicious or vulnerable image, a compromised application, and a user who may create pods. The most common is the application with a bug. Everything below is about making sure that bug stays inside one container.

## Settings that give the node away

Each of these is a field in the pod spec. Each removes one wall that [Part I]({{ site.baseurl }}{% link _ctr/04-02-mounts-and-flags.md %}) described.

| Setting | What the container gets | Typical abuse |
|---|---|---|
| `privileged: true` | all capabilities, all host devices, no seccomp, no AppArmor profile | mount the node's disk device, or `nsenter` into PID 1's namespaces: a root shell on the node |
| `hostPID: true` | the node's process list | read `/proc/PID/environ` (secrets of other pods), signal processes, and with root or `SYS_PTRACE` reach `/proc/PID/root`, the other process's filesystem |
| `hostNetwork: true` | the node's network namespace | reach services bound to the node's `127.0.0.1` (kubelet, local agents), the cloud metadata address, and traffic that NetworkPolicy would not let a pod network see; sniff with `NET_RAW` |
| `hostIPC: true` | the node's shared memory | read or poison data other host processes put in shared memory |
| `hostPath` volume | a directory of the node | `/` is the node; the container-runtime socket is control of every container; `/etc`, `/root/.ssh` or `/var/lib/kubelet` are credentials; a writable `/var/log` can be abused with symlinks to read other files |
| `capabilities.add` | any of the [capabilities that equal root]({{ site.baseurl }}{% link _ctr/02-03-capabilities-and-root.md %}) | `SYS_ADMIN`, `SYS_PTRACE`, `SYS_MODULE`, `NET_ADMIN`, `DAC_READ_SEARCH` each have a known route out |
| `hostPort` | a port on the node's address | bypasses Service and Ingress paths, and ties the pod to one node |
| `procMount: Unmasked` | unmasked `/proc` paths | writes to kernel interfaces that are normally hidden |
| `seccompProfile: Unconfined`, `appArmorProfile: Unconfined` | no syscall filter, no LSM confinement | every kernel bug is reachable |
| `sysctls` outside the safe set | kernel parameters of the node (non-namespaced ones) | changing global kernel behaviour |
| `hostProcess: true` (Windows) | runs as a process on the Windows node | same as privileged |

One line, as a Linux user would write it, shows how short the last step is: from a privileged pod with `hostPID`, `nsenter --target 1 --mount --uts --ipc --net --pid -- sh` gives a shell in the node's own namespaces. The kernel will not stop a pod that you configured to be the host.

> **Note:** Several settings are dangerous even without a malicious author. A "monitoring agent" or "CNI plugin" really does need hostNetwork or hostPath. The rule is not "never", it is "only in a reserved namespace that normal users cannot create pods in, from a reviewed manifest".

### The privilege you may not notice

Permission to create pods is permission to run anything the admission chain allows, as the node's runtime. If nothing restricts pod specs, a user with `create` on `pods` (or on `deployments`, `jobs`, `cronjobs`, which create pods) can ask for `privileged: true` and become root on a node. This is why RBAC alone is not enough, and why the next modules add admission control. RBAC verbs that lead here are listed in the Authorization section.

Also remember the defaults when nothing is set:

| Field | Default when omitted |
|---|---|
| `securityContext.runAsUser` | the image's `USER`, often root |
| `allowPrivilegeEscalation` | `true` |
| `capabilities` | the runtime default set (14 in Docker; containerd's list is similar) |
| `seccompProfile` | none: containers run **Unconfined** unless the kubelet enables `seccompDefault` |
| `readOnlyRootFilesystem` | `false` |
| `automountServiceAccountToken` | `true` |
| `hostNetwork`, `hostPID`, `hostIPC`, `privileged` | `false` |

Kubernetes' defaults are not wild, but they are not hardened either: you must opt in to safe settings.

## Looking at a running pod

From inside a container you can see how much of the above you have. These commands only read:

```
id                                  # who am I (UID 0?)
grep -E 'Cap(Eff|Bnd)|NoNewPrivs|Seccomp' /proc/self/status
                                    # capabilities, no_new_privs, seccomp mode (0 = none, 2 = filter)
cat /proc/1/cgroup                  # cgroup path of this container
ls /var/run/secrets/kubernetes.io/serviceaccount/    # is a token mounted?
mount | grep -E ' / |hostPath|/host' # writable root? unexpected host mounts?
ls /dev | head                      # many devices = privileged
ps aux | head                       # whole node's processes = hostPID
```

`Seccomp: 2` means a filter is active, `NoNewPrivs: 1` means `allowPrivilegeEscalation: false` is in force, and a `CapEff` of `000001ffffffffff` (or similar, all bits) is a privileged container. Reading these in a test pod tells you what your policies really enforce. From the outside, config scanners (kubesec, kube-score, kube-linter, Trivy's misconfiguration scan) rate a manifest before it is deployed; the Detection and operations section covers them.

> **Key idea:** every host-sharing field in a pod spec (`privileged`, `hostPID`, `hostNetwork`, `hostIPC`, `hostPath`, extra capabilities) removes a wall, and whoever can create pods can set them. Keep them off by default, and allow them only in reserved namespaces.
