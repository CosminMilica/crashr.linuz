---
title: "Pod differences"
order: 3
level: windows
summary: "What changes in a Pod spec on Windows: fields the API server rejects, fields that behave differently, stopping containers, paths, logs and kubelet flags."
topics: ["spec.os", "securityContext", "terminationGracePeriodSeconds", "LogMonitor"]
takeaways:
  - "With `spec.os.name: windows` the API server rejects Linux-only fields such as `hostPID`, `capabilities`, `runAsUser`, `sysctls`."
  - "Use `windowsOptions.runAsUserName` for identity; `runAsNonRoot` works and blocks `ContainerAdministrator`."
  - "Windows has no signals, so the stop sequence differs, and the default 5 second wait is baked into the image."
  - "Programs that log to the event log or ETW show nothing in `kubectl logs`; LogMonitor copies them to stdout."
  - "Kubelet reserved and eviction flags only change allocatable on Windows; nothing is enforced, and there is no OOM eviction."
---

## Rejected, ignored or different

When `spec.os.name` is `windows`, the API server **refuses** a Pod that sets any field built on a Linux idea. You get an error at creation rather than a Pod that quietly runs differently. Other fields are accepted but behave differently. This table groups them.

| Group | Fields | On Windows |
|---|---|---|
| Host namespaces | `hostPID`, `hostIPC`, `shareProcessNamespace` | rejected; Windows has no such namespaces. Containers of a Pod share only the network |
| Linux security | `seLinuxOptions`, `seccompProfile`, `capabilities`, `procMount`, `allowPrivilegeEscalation`, `privileged` | rejected; none of these exists |
| Linux identity | `runAsUser`, `runAsGroup`, `supplementalGroups`, `fsGroup`, `fsGroupChangePolicy` | rejected; use `windowsOptions.runAsUserName` instead |
| Kernel tuning | `sysctls` | rejected |
| Filesystem | `readOnlyRootFilesystem` | rejected; the registry and system processes in a container need write access |
| Network | `hostNetwork` | not possible; Pods always get a container network |
| Memory | `emptyDir` with `medium: Memory` | not possible |
| Volumes | `volumeDevices`, `mountPropagation` | not available |
| Memory pages | HugePages | not available |

Two fields look similar and differ:

- `runAsNonRoot` **works**. It stops a container that would run as `ContainerAdministrator`, the closest thing to root. Of the Pod-level `securityContext` fields, only `runAsNonRoot` and `windowsOptions` have any effect on Windows.
- `terminationMessagePath` keeps its default value, which does not exist on Windows and so does no harm. Windows cannot map a single file into a container, so avoid pointing it at a path of your own.

The `dnsPolicy` value `ClusterFirstWithHostNet` also makes no sense, since there is no host networking.

Privileged containers have a substitute, the HostProcess container, described in the Identity and secrets module.

The check works in both directions. A Pod with `os.name: linux` may not set `windowsOptions`. Setting `os.name` is therefore not paperwork: it switches these checks on.

## Different ideas under the same names

Some words in Kubernetes carry Linux assumptions. This table gives the Windows equivalent so your manifests and images make sense.

| Idea | Linux | Windows |
|---|---|---|
| User identity | an integer UID, a GID; names are aliases in `/etc/passwd` | a longer binary **SID**, kept in the Security Account Manager (SAM). The SAM is not shared between host and container or between containers |
| File permissions | a bitmask for owner, group, others, plus optional ACLs | an access control list based on SIDs |
| Paths | `/` | `\`. Go-based tools usually accept both, but a path or command line interpreted inside the container may need `\` |
| Stop signal | `SIGTERM`, then `SIGKILL` | no signals: GUI programs get `WM_CLOSE`, console programs a Ctrl-C or Ctrl-Break event, services a stop control code |
| Exit code | 0 is success | 0 is success; the exact error values can differ from Linux |

Exit codes that the Kubernetes components themselves return are unchanged.

## Stopping a container

`terminationGracePeriodSeconds` does not behave as on Linux. With the Docker runtime, the process in the container's entrypoint receives a shutdown event, Windows waits 5 seconds by default, and then it shuts down everything else the usual Windows way. That 5 seconds is a registry value inside the container image, so you can change it only when you build the image. Using containerd is listed as a requirement for `terminationGracePeriodSeconds` to work on Windows.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 150" role="img" aria-label="Stopping a Windows container with the Docker runtime in three steps. First the entrypoint process receives a shutdown event. Then Windows waits five seconds by default, a registry value inside the image. Then all remaining processes are stopped the normal Windows way.">
    <defs><marker id="pd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="10" y="30" width="190" height="64" rx="8" /><text x="105" y="54">kubelet stops</text><text x="105" y="76">the container</text></g>
    <g class="node node--proc"><rect x="255" y="30" width="190" height="64" rx="8" /><text x="350" y="54">entrypoint gets</text><text x="350" y="76">shutdown event</text></g>
    <g class="node node--muted"><rect x="500" y="30" width="190" height="64" rx="8" /><text x="595" y="54">wait 5 s, then</text><text x="595" y="76">stop everything</text></g>
    <path class="edge" d="M200 62H255" marker-end="url(#pd-head)" />
    <path class="edge" d="M445 62H500" marker-end="url(#pd-head)" />
    <text class="edge-label" x="350" y="124">the 5 s comes from the image, not from your Pod spec</text>
  </svg>
  <figcaption>Do your clean-up in the shutdown handler, and keep it fast; the Pod's grace period does not stretch this window under the Docker runtime</figcaption>
</figure>

For the general model of Pod shutdown, see the Pod lifecycle section.

## Logs from Windows programs

Many Windows programs write to the Windows event log or to ETW (Event Tracing for Windows) instead of standard output, so `kubectl logs` shows nothing. **LogMonitor**, an open source tool from Microsoft, fixes that. You copy its binary and a configuration file into the image and make it the entrypoint. It watches event logs, ETW providers and log files that you list, and writes the entries to standard output, where the kubelet collects them as usual.

## Kubelet differences

Some kubelet options behave differently on a Windows node:

| Option | On Windows |
|---|---|
| `--windows-priorityclass` | sets the scheduling priority of the kubelet process itself, so Pods cannot starve it (more in the resources module) |
| `--kube-reserved`, `--system-reserved`, `--eviction-hard` | change the node's **allocatable** amount, but nothing is enforced |
| `--enforce-node-allocatable` | eviction through it is not implemented |
| the `PIDPressure` condition | not implemented |
| out-of-memory eviction | the kubelet does not do it |

> **Key idea:** with `spec.os.name: windows` the API server rejects every field that assumes Linux (host namespaces, capabilities, UIDs, SELinux), so use `windowsOptions` for identity, expect different stop behaviour and add LogMonitor if your program does not log to standard output.
