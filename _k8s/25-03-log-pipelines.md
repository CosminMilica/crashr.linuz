---
title: "Log pipelines"
order: 3
level: observability
summary: "Getting logs off the node: a node agent on every node, a streaming sidecar, a sidecar with its own agent, or pushing from the app. When to use each."
topics: ["node agent", "streaming sidecar", "cluster-level logging", "DaemonSet"]
takeaways:
  - "Run a node agent as a DaemonSet: one per node, no app changes, and `kubectl logs` keeps working."
  - "A streaming sidecar tails a log file to its own stdout; use it only for apps that insist on writing files."
  - "A sidecar stores every line twice on the node, so for one log file point it at `/dev/stdout` instead."
  - "A full agent per Pod costs CPU and memory each time, and its logs never show in `kubectl logs`."
  - "Direct push ties every service to one backend and forces the app to buffer or drop lines when it is down."
---

## Why a pipeline

The previous module ended on a problem: container logs live on one node's disk and vanish with the Pod. **Cluster-level logging** means logs get a storage and lifecycle of their own, independent of nodes, Pods and containers. Kubernetes does not provide that storage. It gives you three ways to move lines off the node and leaves the backend (Loki, Elasticsearch, OpenSearch, a cloud service) to you.

| Pattern | Where the collector runs | Changes needed in your app |
|---|---|---|
| **Node agent** | one per node | none |
| **Sidecar** | one per Pod | a second container (and sometimes a shared volume) |
| **Direct push** | inside the app | the app talks to the backend itself |

## Node agent: the default

A **node-level logging agent** is a small program that reads the log files of every container on its node and ships them to the backend. Because it must run on every node, you run it as a DaemonSet (the DaemonSets part of the StatefulSets & DaemonSets section). Fluent Bit and Fluentd are common agents.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 94" role="img" aria-label="On each node, the application container writes to stdout. The runtime stores it as files under /var/log/pods. A node agent, run as a DaemonSet, tails those files and ships them to the central log backend outside the node.">
    <defs><marker id="lp1-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M141 45H207" marker-end="url(#lp1-head)" />
    <path class="edge" d="M413 45H347" marker-end="url(#lp1-head)" />
    <path class="edge" d="M553 45H619" marker-end="url(#lp1-head)" />
    <text class="edge-label" x="174" y="33">stdout</text>
    <text class="edge-label" x="380" y="33">tails</text>
    <text class="edge-label" x="586" y="33">ships</text>
    <g class="node node--proc"><rect x="1" y="23" width="140" height="44" rx="8" /><text x="71" y="45">app container</text></g>
    <g class="node node--muted"><rect x="207" y="23" width="140" height="44" rx="8" /><text x="277" y="45">/var/log/pods</text></g>
    <g class="node node--call"><rect x="413" y="23" width="140" height="44" rx="8" /><text x="483" y="45">node agent</text></g>
    <g class="node node--ok"><rect x="619" y="23" width="140" height="44" rx="8" /><text x="689" y="45">log backend</text></g>
  </svg>
  <figcaption>One agent per node serves every Pod on it, and the applications never know it exists</figcaption>
</figure>

It is the best default: one agent per node, no change to any application, and `kubectl logs` keeps working because the kubelet still writes the files. The agent can add Pod, namespace and label metadata to each line when it parses the file path.

## Streaming sidecar: when the app writes files

Some programs insist on writing log **files**, or write two logs in two formats. A **streaming sidecar** container shares a volume with the app, tails one file and prints it to its own stdout. The kubelet and the node agent then treat it like any other container log.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 94" role="img" aria-label="Inside one Pod, the application container writes a log file to a shared volume. A streaming sidecar container tails that file and prints it to its own stdout. From there the kubelet, kubectl logs and the node agent see it like any container log.">
    <defs><marker id="lp2-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M131 45H191" marker-end="url(#lp2-head)" />
    <path class="edge" d="M391 45H331" marker-end="url(#lp2-head)" />
    <path class="edge" d="M561 45H621" marker-end="url(#lp2-head)" />
    <text class="edge-label" x="161" y="33">file</text>
    <text class="edge-label" x="361" y="33">tails</text>
    <text class="edge-label" x="591" y="33">prints</text>
    <g class="node node--proc"><rect x="1" y="23" width="130" height="44" rx="8" /><text x="66" y="45">app container</text></g>
    <g class="node node--muted"><rect x="191" y="23" width="140" height="44" rx="8" /><text x="261" y="45">shared volume</text></g>
    <g class="node node--call"><rect x="391" y="23" width="170" height="44" rx="8" /><text x="476" y="45">streaming sidecar</text></g>
    <g class="node node--ok"><rect x="621" y="23" width="138" height="44" rx="8" /><text x="690" y="45">its own stdout</text></g>
  </svg>
  <figcaption>The sidecar does no parsing: it only moves a file's lines onto the stream the kubelet already collects</figcaption>
</figure>

A Pod whose app writes an access log and an application log in different formats, with one sidecar for each so the two streams stay separate:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: reports
  labels:
    app: reports
spec:
  containers:
    - name: app
      image: busybox:1.37
      command: ["/bin/sh", "-c"]
      args:
        - |
          i=0
          while true; do
            echo "GET /report/$i 200" >> /var/log/app/access.log
            echo "level=info msg=\"report built\" n=$i" >> /var/log/app/app.log
            i=$((i+1))
            sleep 2
          done
      volumeMounts:
        - name: logs
          mountPath: /var/log/app
    - name: access-log
      image: busybox:1.37
      command: ["/bin/sh", "-c", "tail -n+1 -F /var/log/app/access.log"]
      volumeMounts:
        - name: logs
          mountPath: /var/log/app
          readOnly: true
    - name: app-log
      image: busybox:1.37
      command: ["/bin/sh", "-c", "tail -n+1 -F /var/log/app/app.log"]
      volumeMounts:
        - name: logs
          mountPath: /var/log/app
          readOnly: true
  volumes:
    - name: logs
      emptyDir: {}
```

Each stream is now readable on its own: `kubectl logs reports -c access-log` and `kubectl logs reports -c app-log`. Native sidecars, which start before the app and stop after it, are explained in the Pods section; they suit this job too.

> **Note:** a streaming sidecar costs disk. Every line is stored twice on the node, once in the app's file and once in the sidecar's log, even for a Pod that uses almost no CPU or memory. If the app writes one log file, point that file at `/dev/stdout` instead of adding a sidecar. A small `logrotate` sidecar can rotate files the app will not rotate, but plain stdout leaves rotation and retention to the kubelet, which is simpler.

## Sidecar with its own agent

If the node agent is not flexible enough, you can run a full logging agent (Fluentd, for example) as a sidecar, with its own configuration in a ConfigMap, reading from the shared volume and sending to the backend directly. Think hard before choosing it:

- it can use a lot of CPU and memory, **once per Pod**;
- its logs never pass through the kubelet, so `kubectl logs` shows nothing of them.

Use it only where one workload needs parsing or routing that the shared node agent cannot offer.

## Direct push

An app can also send its logs to the backend itself, through a client library or an HTTP call. Kubernetes has nothing to say about this: it is outside the platform. It works, but it ties every service to one backend and one library, and when the backend is down the app has to buffer or drop lines. `kubectl logs` shows nothing unless the app also prints to stdout.

## Which one?

| If | Use |
|---|---|
| the app logs to stdout and stderr | the node agent, nothing else |
| the app writes one file you can redirect | point it at `/dev/stdout`, then the node agent |
| the app writes several files or several formats | one streaming sidecar per file, plus the node agent |
| one workload needs its own parsing, routing or credentials | a sidecar with an agent, accepting the cost |
| you need logs that outlive the cluster | any of them, with a backend outside the cluster |

> **Key idea:** run one log agent per node as a DaemonSet and make applications log to stdout. Add a streaming sidecar only for programs that write files, and keep a per-Pod agent for the rare workload that really needs it.
