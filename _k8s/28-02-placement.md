---
title: "Placement"
order: 2
level: windows
summary: "Getting Windows Pods onto Windows nodes: spec.os.name, the os and windows-build labels, nodeSelector, taints and tolerations, and a RuntimeClass that bundles them."
topics: ["spec.os.name", "nodeSelector", "windows-build", "RuntimeClass"]
takeaways:
  - "The scheduler cannot see inside an image and ignores `spec.os.name`, so you must steer Windows Pods yourself."
  - "Set `spec.os.name` on every Pod so the API server rejects fields that cannot work for that OS."
  - "A `nodeSelector` on `kubernetes.io/os` plus the quoted `node.kubernetes.io/windows-build` label is the recommended way."
  - "Taint Windows nodes `os=windows:NoSchedule` when you cannot edit Linux workloads; a toleration alone does not attract Pods."
  - "A RuntimeClass with `scheduling` holds selector and toleration once, with one class per Windows build."
---

## The scheduler does not know your image

A scheduler checks resources, selectors and taints. It cannot open your image and see that it holds Windows binaries. If a Windows Pod has no rule that keeps it off Linux nodes, it may be placed on one, and then it fails to start. The same is true the other way round.

So you need to say where a Pod may go. There are four tools, and a mixed cluster usually uses more than one.

| Tool | What it does | Who sets it |
|---|---|---|
| `spec.os.name` | declares which OS the containers are made for (`linux` or `windows`) | Pod author |
| `nodeSelector` | only nodes with matching labels are candidates | Pod author |
| node taint + toleration | nodes repel every Pod that does not tolerate the taint | node operator, plus Pod author |
| RuntimeClass `scheduling` | injects a selector and tolerations into Pods that name the class | cluster administrator |

## Declare the OS

Set `spec.os.name` on every Pod: `windows` for Windows containers, `linux` for Linux ones. It lets the API server reject fields that cannot work for that OS (the next module lists them) and lets other tools, such as Pod Security admission, apply the right checks.

> **Note:** the scheduler **ignores** `spec.os.name`. It does not move the Pod to a matching node. You still need a `nodeSelector` or a taint and toleration.

## Labels the kubelet adds

Every node carries these labels, set automatically:

| Label | Values | Use it to |
|---|---|---|
| `kubernetes.io/os` | `windows` or `linux` | separate the two kinds of node |
| `kubernetes.io/arch` | `amd64`, `arm64`, ... | pick the CPU architecture |
| `node.kubernetes.io/windows-build` | `10.0.20348` (Windows Server 2022), `10.0.26100` (Windows Server 2025) | match the image's Windows version to the node's |

The build label holds the major, minor and build number of the host, and a Pod's image has to agree with it. In a cluster with a single Windows version you can skip it. As soon as two versions run side by side, it is required.

## Way 1: a nodeSelector on every Windows Pod

This is the recommended way. The Linux workloads in the cluster stay untouched.

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: legacy-site
  labels:
    app: legacy-site
spec:
  replicas: 2
  selector:
    matchLabels:
      app: legacy-site
  template:
    metadata:
      labels:
        app: legacy-site
    spec:
      os:
        name: windows
      nodeSelector:
        kubernetes.io/os: windows
        node.kubernetes.io/windows-build: "10.0.20348"
      containers:
        - name: iis
          image: mcr.microsoft.com/windows/servercore/iis:windowsservercore-ltsc2022
          ports:
            - containerPort: 80
          resources:
            requests:
              cpu: 250m
              memory: 512Mi
            limits:
              cpu: "1"
              memory: 1Gi
```

The image tag says `ltsc2022` and the selector says build `10.0.20348`, which is Windows Server 2022. Those two must agree. Note that the build label value is a string, so it is quoted.

## Way 2: taint the Windows nodes

A nodeSelector on every Windows Pod is fine for new workloads. In a cluster with many existing Linux Deployments, community charts and operators that generate Pods, changing every Pod to keep it away from Windows nodes is the problem, not the Windows Pods. A taint on the Windows nodes turns the problem around: nothing lands there unless it opts in.

The kubelet can add the taint when the node registers, with the flag `--register-with-taints='os=windows:NoSchedule'`. (Taints and the three effects are explained in the Scheduling section.) A Windows Pod then needs both a selector and a matching toleration:

```yaml
spec:
  os:
    name: windows
  nodeSelector:
    kubernetes.io/os: windows
    node.kubernetes.io/windows-build: "10.0.20348"
  tolerations:
    - key: os
      operator: Equal
      value: windows
      effect: NoSchedule
```

The toleration only **allows** the Pod onto the tainted nodes. It does not **attract** it there, so the selector stays.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 270" role="img" aria-label="A Windows Pod with a nodeSelector and a toleration is tested against three nodes. A Linux node is rejected because its os label is linux. A Windows Server 2025 node is rejected because its windows-build label is 10.0.26100 and the Pod wants 10.0.20348. A Windows Server 2022 node is accepted: the labels match and the Pod tolerates the os windows taint.">
    <defs><marker id="pl-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="80" width="230" height="110" rx="8" /><text x="125" y="104">Windows Pod</text><text x="125" y="128">os: windows</text><text x="125" y="150">build 10.0.20348</text><text x="125" y="172">tolerates os=windows</text></g>
    <g class="node node--muted"><rect x="400" y="10" width="290" height="56" rx="8" /><text x="545" y="32">Linux node</text><text x="545" y="52">os=linux</text></g>
    <g class="node node--muted"><rect x="400" y="107" width="290" height="56" rx="8" /><text x="545" y="129">Windows Server 2025</text><text x="545" y="149">build 10.0.26100</text></g>
    <g class="node node--ok"><rect x="400" y="204" width="290" height="56" rx="8" /><text x="545" y="226">Windows Server 2022</text><text x="545" y="246">build 10.0.20348</text></g>
    <path class="edge" d="M240 110L400 40" marker-end="url(#pl-head)" />
    <path class="edge" d="M240 135L400 135" marker-end="url(#pl-head)" />
    <path class="edge" d="M240 160L400 232" marker-end="url(#pl-head)" />
    <text class="edge-label" x="290" y="52">no: os label</text>
    <text class="edge-label" x="285" y="126">no: build</text>
    <text class="edge-label" x="300" y="204">yes</text>
  </svg>
  <figcaption>The selector removes nodes with the wrong OS or build; the toleration lets the Pod onto the tainted node that is left</figcaption>
</figure>

## Way 3: a RuntimeClass that carries the rules

With Way 2, every Windows Pod repeats the selector and the toleration. A **RuntimeClass** can hold them once. A Pod that sets `runtimeClassName` gets the class's `nodeSelector` merged in and its `tolerations` added when it is admitted. (RuntimeClass in general is the Containers section's topic.)

```yaml
apiVersion: node.k8s.io/v1
kind: RuntimeClass
metadata:
  name: windows-2022
handler: runhcs-wcow-process
scheduling:
  nodeSelector:
    kubernetes.io/os: windows
    kubernetes.io/arch: amd64
    node.kubernetes.io/windows-build: "10.0.20348"
  tolerations:
    - key: os
      operator: Equal
      value: windows
      effect: NoSchedule
```

A Pod then only needs `runtimeClassName: windows-2022` and `os.name: windows`. One class per Windows build keeps the build number in a single place: when you move to Windows Server 2025, you add a class and change the name in your Deployments.

> **Note:** `handler` must name a handler that the container runtime on the Windows nodes really defines. A class pointing at a handler that is not configured makes the Pods fail to start.

## Which way?

| Situation | Choice |
|---|---|
| New cluster or new workloads, one Windows version | `nodeSelector` on `kubernetes.io/os` |
| Lots of existing Linux workloads you cannot edit | taint the Windows nodes, tolerate in Windows Pods |
| Several Windows versions | add the `windows-build` label to the selector |
| Many Windows Deployments in many teams | a RuntimeClass per Windows version |

> **Key idea:** the scheduler does not read `spec.os.name`, so steer Windows Pods yourself: a `nodeSelector` on `kubernetes.io/os` and the `windows-build` label, optionally with a taint and toleration or a RuntimeClass that carries both.
