---
title: "Debugging in place"
order: 6
level: pods
summary: "Changing the container list of a running Pod: ephemeral containers for debugging with kubectl debug, and the alpha dynamic subresource for adding and removing app containers."
topics: ["ephemeral containers", "kubectl debug", "pods/dynamic", "DynamicContainers"]
takeaways:
  - "A Pod container list is fixed at creation; two subresources add containers to a running Pod."
  - "An ephemeral container (stable) is for troubleshooting: `kubectl debug -it web --image=busybox:1.37 --target=nginx`."
  - "Ephemeral containers cannot have ports, probes or resources, are never restarted, and cannot be removed once added."
  - "`pods/ephemeralcontainers` is not in the default `admin` and `edit` roles; an administrator must grant it."
  - "Dynamic containers (alpha, off by default) add and remove real app containers through the `dynamic` subresource."
---

## The container list is fixed

When you create a Pod, its list of containers is set. You cannot add a container to it afterwards: you replace the Pod. That is usually fine, but not when you need to look inside a Pod that misbehaves right now, whose image has no shell, or whose container keeps crashing. Replacing it would also lose the state you want to see.

Two Pod subresources let you add containers to a running Pod:

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 250" role="img" aria-label="Two ways to change a running Pod. kubectl debug writes to the pods/ephemeralcontainers subresource, which adds an ephemeral debug container to the Pod. A patch through the pods/dynamic subresource, which is alpha, adds or removes an app container such as worker. The existing app container stays untouched in both cases.">
    <defs><marker id="dbg-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="40" width="190" height="44" rx="8" /><text x="105" y="62">kubectl debug</text></g>
    <g class="node node--proc"><rect x="10" y="156" width="190" height="44" rx="8" /><text x="105" y="178">patch (alpha)</text></g>
    <g class="node node--call"><rect x="230" y="40" width="250" height="44" rx="8" /><text x="355" y="62">pods/ephemeralcontainers</text></g>
    <g class="node node--call"><rect x="230" y="156" width="250" height="44" rx="8" /><text x="355" y="178">pods/dynamic</text></g>
    <rect x="510" y="10" width="200" height="230" rx="12" fill="none" stroke="var(--amber-500)" stroke-width="2" stroke-dasharray="8 5" />
    <text class="band-label" x="526" y="26">running Pod</text>
    <g class="node node--ok"><rect x="525" y="40" width="170" height="44" rx="8" /><text x="610" y="62">ephemeral: debug</text></g>
    <g class="node node--muted"><rect x="525" y="98" width="170" height="44" rx="8" /><text x="610" y="120">app (kept)</text></g>
    <g class="node node--ok"><rect x="525" y="156" width="170" height="44" rx="8" /><text x="610" y="178">app: worker</text></g>
    <path class="edge" d="M200 62H230" marker-end="url(#dbg-head)" />
    <path class="edge" d="M200 178H230" marker-end="url(#dbg-head)" />
    <path class="edge" d="M480 62H525" marker-end="url(#dbg-head)" />
    <path class="edge" d="M480 178H525" marker-end="url(#dbg-head)" />
  </svg>
  <figcaption>Both subresources add containers without recreating the Pod or touching the existing app container</figcaption>
</figure>

## Ephemeral containers

An **ephemeral container** is a temporary container added to an existing Pod for troubleshooting. It is stable since v1.25. You use it to inspect, not to run your application.

It is written with the same container fields as other containers, but many are not allowed:

| Allowed or not | Fields |
|---|---|
| not allowed | `ports`, `livenessProbe`, `readinessProbe`, `resources`, container-level namespace options such as `hostCgroupNamespace`, `restartPolicy` |
| allowed | `image`, `command`, `args`, `env`, `volumeMounts`, `securityContext` and the other basic fields |

Other rules:

- It is never restarted and has no resource guarantee.
- You cannot change or remove it once added.
- It is added through the `ephemeralcontainers` subresource, not by editing `spec`, so `kubectl edit` cannot add one.
- Static Pods do not support them.

### With kubectl debug

```
kubectl debug -it web --image=busybox:1.37 --target=nginx
```

This adds an ephemeral container with a busybox shell to the Pod `web` and attaches your terminal. `--target=nginx` names the container whose processes you want to inspect. Use `-c` to give the debug container a name. Because the container shares the Pod's network, you can reach the app on `localhost`.

It is the answer to the most common problem: a minimal image (a distroless image, for example) that has no shell, so `kubectl exec` has nothing to run. The debug container brings its own tools.

`kubectl debug` has two more modes that do not use ephemeral containers:

| Command shape | What it does |
|---|---|
| `kubectl debug web -it --image=busybox:1.37 --copy-to=web-debug` | makes a **copy** of the Pod you can break freely; with `--set-image` you can swap images in the copy, and process sharing is on by default |
| `kubectl debug node/mynode -it --image=busybox:1.37` | starts a Pod on a node to inspect the node |

### Permissions

Adding an ephemeral container is a distinct API operation on purpose. The `pods/ephemeralcontainers` subresource is **not** in the default `admin` and `edit` ClusterRoles. An administrator has to grant `patch` (and usually `update`) on it before `kubectl debug` works. Some admission rules and policies do not know about ephemeral containers, so a separate permission lets you decide who may put code into running Pods. The container-security course lists it among the [dangerous permissions]({{ site.baseurl }}{% link _ctr/10-04-dangerous-permissions.md %}).

### Process visibility

To see the app's processes from a debug container, the Pod needs a shared process namespace (`shareProcessNamespace: true`, see the module on shared context). With `--target`, kubectl names the container whose processes you want to look at.

## Dynamic containers

Dynamic containers are **alpha in v1.38**, behind the `DynamicContainers` feature gate, and off by default. They work only if you turn that gate on for the API server and for the kubelet of each node that should support them. If the node does not support them, the API server rejects the update.

They let you add and remove **app containers** in a Pod that is already running, without recreating it. A normal replacement means scheduling, new network and volume setup, and new init container runs, which can take a long time. With dynamic containers that work is done once.

| Use | Example |
|---|---|
| Pods that are ready for work | create Pods ahead of time (a warm pool) and add a container when a request arrives |
| Frameworks that run their own tasks | a scheduler-like framework (Ray or Slurm, for instance) treats the Pod as a fixed block of resources and starts task containers in it |
| Replacing one app container | add a container with a new name and the new version, then remove the old one |

### How it works

You update the Pod through its `dynamic` subresource. One request can change several things: add, remove and reorder entries in `spec.containers`, change an image, or change CPU and memory like the `resize` subresource does. The kubelet then **allocates** the change: it checks that the node can fit it and reserves the resources, all changes together or none. If it cannot, the Pod gets the condition `PodResizePending` with reason `Deferred` or `Infeasible`, and the kubelet retries deferred changes later.

An added container that is not allocated yet is `Waiting` with reason `Unallocated` and does not affect the Pod's readiness. Once allocated, it starts, and the Pod stays unready until that container reports ready. A removed container is stopped with the normal grace period and never restarted. Its status stays in `status.containerStatuses` as `Terminated` and its logs remain readable through the Pod's `log` API. Per Pod, the kubelet retains status and logs for at most 10 removed containers. You cannot reuse the name of a container whose old status still exists: give every added container a new name.

### Limits

- Linux nodes only; the Pod must be `Running`, not terminating, with its non-restartable init containers finished; not for static Pods.
- App containers only: no adding, removing or reordering of init, sidecar or ephemeral containers. You cannot remove the last app container.
- No privileged containers, no `hostPort`, no `securityContext.cgroupOptions`.
- Only CPU and memory resources, and the change must not alter the Pod's QoS class. A container added to a `BestEffort` Pod cannot set any requests or limits.
- New containers can use only volumes and ResourceClaims the Pod already has.
- Some controllers, service meshes and logging agents assume the container list never changes and may not notice the new containers.

### Security

The `dynamic` subresource lets the holder run any code in the Pod, so the default `admin` and `edit` roles do not include `pods/dynamic`. The built-in admission controllers (Pod Security admission, LimitRanger, ResourceQuota, ServiceAccount) do run on it, so a namespace that enforces the `restricted` Pod Security Standard rejects a container that violates it.

> **Note:** admission webhooks and policies run only for the resources their rules match. A rule that matches `pods` and `CREATE` does **not** run for an update through `pods/dynamic`. If you enforce rules on Pods this way, add `pods/dynamic` with the `UPDATE` operation, and check the whole Pod, not only `spec.containers`. While the feature is alpha, the API server does not check that your webhooks cover it.

To stop people changing Pods this way, do not grant `pods/dynamic`, start the API server with `--disable-pod-subresources=dynamic`, or reject the updates with a ValidatingAdmissionPolicy.

## Ephemeral or dynamic?

| | Ephemeral container | Dynamic container |
|---|---|---|
| Purpose | troubleshooting | running work |
| Stage | stable since v1.25 | alpha in v1.38, `DynamicContainers` gate, off by default |
| Subresource | `ephemeralcontainers` | `dynamic` |
| Resources, ports, probes | not allowed | allowed |
| Affects Pod readiness | no | yes, once allocated |
| Can be removed | no | yes |

> **Key idea:** a Pod's containers are fixed at creation, with two escape hatches through separate subresources: ephemeral containers (stable, for debugging with `kubectl debug`) and dynamic containers (alpha, add and remove real app containers), each guarded by its own permission.
