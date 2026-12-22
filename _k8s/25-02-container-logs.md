---
title: "Container logs"
order: 2
level: observability
summary: "What happens to a container's stdout and stderr, reading them with kubectl logs, what survives a restart or an eviction, and how the kubelet rotates log files."
topics: ["kubectl logs", "CRI logging", "log rotation", "containerLogMaxSize"]
takeaways:
  - "Write only to stdout and stderr; the runtime stores them on the node and `kubectl logs` reads that file through the kubelet."
  - "`kubectl logs --previous` reads the last terminated run, which is the first step for a `CrashLoopBackOff`."
  - "Logs vanish with the Pod or the node, so anything you need after a failure must be shipped off the node."
  - "The kubelet rotates at `containerLogMaxSize` (10Mi) and `kubectl logs` shows only the newest file."
  - "Log one event per line, never write log files inside the container, and keep secrets out of logs."
---

## From stdout to kubectl logs

The simplest logging contract in Kubernetes is also the one you should use: **the application writes to standard output and standard error, and nothing else.** The container runtime captures both streams, writes them to a file on the node in the CRI logging format, and the kubelet serves that file through the API.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 154" role="img" aria-label="A container writes to stdout and stderr. The container runtime writes the output to a file under /var/log/pods on the node. The kubelet reads and rotates that file. When you run kubectl logs, the request goes to the API server, which asks the kubelet on that node, and the kubelet returns the content of the file.">
    <defs><marker id="clog-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M121 40H191" marker-end="url(#clog-head)" />
    <path class="edge" d="M321 40H391" marker-end="url(#clog-head)" />
    <path class="edge" d="M591 40H541" marker-end="url(#clog-head)" />
    <path class="edge" d="M121 122H191" marker-end="url(#clog-head)" />
    <path class="edge" d="M321 122H675V62" marker-end="url(#clog-head)" />
    <text class="edge-label" x="156" y="30">streams</text>
    <text class="edge-label" x="356" y="30">writes</text>
    <text class="edge-label" x="566" y="30">reads</text>
    <text class="edge-label" x="500" y="112">asks the node</text>
    <g class="node node--proc"><rect x="1" y="18" width="120" height="44" rx="8" /><text x="61" y="40">container</text></g>
    <g class="node node--call"><rect x="191" y="18" width="130" height="44" rx="8" /><text x="256" y="40">runtime</text></g>
    <g class="node node--muted"><rect x="391" y="18" width="150" height="44" rx="8" /><text x="466" y="40">/var/log/pods</text></g>
    <g class="node node--call"><rect x="591" y="18" width="168" height="44" rx="8" /><text x="675" y="40">kubelet</text></g>
    <g class="node node--ok"><rect x="1" y="100" width="120" height="44" rx="8" /><text x="61" y="122">kubectl logs</text></g>
    <g class="node node--call"><rect x="191" y="100" width="130" height="44" rx="8" /><text x="256" y="122">API server</text></g>
  </svg>
  <figcaption>The log file lives on the node. The kubelet is the only thing that reads it for you, so kubectl logs only works while the node and the file exist</figcaption>
</figure>

Here is a Pod that writes to both streams:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: orders
  labels:
    app: orders
spec:
  containers:
    - name: orders
      image: busybox:1.37
      command: ["/bin/sh", "-c"]
      args:
        - |
          i=0
          while true; do
            echo "order $i accepted"
            echo "order $i: stock low" >&2
            i=$((i+1))
            sleep 2
          done
      resources:
        requests:
          cpu: 10m
          memory: 16Mi
        limits:
          memory: 32Mi
```

## Reading logs

```
$ kubectl logs orders                       # one container
$ kubectl logs orders -c orders             # name it when the Pod has several
$ kubectl logs orders --previous            # the last terminated run of the container
$ kubectl logs -f orders --tail=20          # follow, starting from the last 20 lines
$ kubectl logs orders --since=1h --timestamps
$ kubectl logs deployment/orders --all-pods=true
$ kubectl logs -l app=orders --all-containers=true --prefix
```

| Flag | Use it to |
|---|---|
| `-c`, `--container` | pick one container in a multi-container Pod |
| `-p`, `--previous` | read the run that just crashed: the usual first step for a `CrashLoopBackOff` |
| `-f`, `--follow` | stream new lines |
| `--tail N` | only the last N lines (the default is all of them) |
| `--since 1h`, `--since-time` | limit by age or by an RFC 3339 timestamp |
| `--timestamps` | prefix each line with the time the runtime stored it |
| `-l`, `--selector` | read every Pod that matches a label selector |
| `--all-containers`, `--all-pods` | cover every container, or every Pod behind a Deployment |
| `--prefix` | put the Pod and container name at the start of each line |
| `--max-log-requests` | how many streams a `-f` on a selector may open (default 5) |
| `--limit-bytes` | stop after N bytes |

`kubectl logs deployment/orders` shows one Pod of the Deployment unless you add `--all-pods`. Merging many Pods is handy for a quick look, not for an investigation: use a central store (next modules).

## What survives and what does not

| Event | Are the logs still there? |
|---|---|
| the container restarts | yes, the kubelet keeps one terminated container and its logs: `--previous` reads it. Older runs are gone |
| the Pod is deleted or evicted | **no**, the containers and their logs go with it |
| the node dies | **no**, the files were on its disk |
| the log file passes its size limit | rotated; `kubectl logs` shows only the newest file |

That list is why a cluster needs a log pipeline that keeps lines **off the node**. A debugging session after a crash should not depend on a Pod that is already gone.

## Rotation

The kubelet rotates container logs. You tune it in the kubelet configuration file (a node setting, not a Pod field):

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
containerLogMaxSize: 20Mi
containerLogMaxFiles: 4
containerLogMaxWorkers: 2
containerLogMonitorInterval: 10s
```

| Field | Default | Meaning |
|---|---|---|
| `containerLogMaxSize` | `10Mi` | size at which a container's log file is rotated |
| `containerLogMaxFiles` | `5` | how many files are kept per container |
| `containerLogMaxWorkers` | `1` | how many rotations may run at once; raise it when logs are huge |
| `containerLogMonitorInterval` | `10s` | how often the kubelet checks sizes; lower it for very chatty containers |

> **Note:** `kubectl logs` reads **only the newest file**. If the kubelet rotates at 10 MiB and the app wrote 40 MiB, you get at most 10 MiB back. The older files are on the node, but nothing in the API returns them.

The directory itself is `/var/log/pods` on Linux. The kubelet setting `podLogsDir` can move it, but processes on the node may assume the default and the kubelet only tracks disk use if the directory sits on the same filesystem as `/var`, so changing it is rarely worth it.

## Separate stdout and stderr

By default `kubectl logs` shows both streams merged. An alpha feature lets you fetch one stream through the Pod's `log` subresource: it is **alpha since v1.32 and off by default**, behind the `PodLogsQuerySplitStreams` feature gate. With the gate on, a query string picks the stream (`Stdout` or `Stderr`), and you need permission on the `log` subresource of the Pod:

```
$ kubectl get --raw "/api/v1/namespaces/default/pods/orders/log?stream=Stderr"
```

## Habits that make logs usable

- Log to stdout and stderr. Do not write log files inside the container: the kubelet cannot rotate them and `kubectl logs` cannot show them.
- One event per line. Put the stack trace on one line, or log JSON, so a collector does not split one error into twenty records.
- Never log secrets or personal data: logs are copied to many places and kept for a long time. See [Useful logs]({{ site.baseurl }}{% link _srs/15-04-useful-logs.md %}) in the Secure & Reliable Systems course.
- Use `--previous` before anything else on a crash loop, then look at the Pod's events and its last state, which the Pod lifecycle section explains.

> **Key idea:** a container's output goes to a file on its node, rotated by the kubelet and read through `kubectl logs`. That file disappears with the Pod or the node, so anything you need after a failure must be shipped elsewhere.
