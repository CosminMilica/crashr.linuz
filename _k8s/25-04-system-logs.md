---
title: "System logs"
order: 4
level: observability
summary: "The logs of Kubernetes itself: where the kubelet, runtime and control plane write, the klog line format, structured and JSON output, verbosity and querying node logs through the API."
topics: ["klog", "journald", "verbosity", "node log query"]
takeaways:
  - "The kubelet and runtime log to the systemd journal; control-plane static Pods and kube-proxy write `.log` files in `/var/log`."
  - "Kubernetes does not rotate those `/var/log` files, so something on the node must."
  - "Components always write to stderr and the launcher decides where it goes; `kube-log-runner` helps where redirection is awkward."
  - "A klog line starts with a severity letter (`I`, `W`, `E`, `F`); structured and JSON logs are partial, so parse defensively."
  - "Node log query reads service logs through `nodes/proxy` and needs `enableSystemLogHandler`; `get` on `nodes/proxy` is powerful."
---

## Two kinds of component

Your applications log through the runtime. Kubernetes' own components do not all follow that path, because some of them run as containers and some run directly on the node.

| Component | How it runs | Where its log goes |
|---|---|---|
| kubelet | a service on the node | the systemd journal (`journalctl -u kubelet`), or a `.log` file in `/var/log` when there is no systemd |
| container runtime | a service on the node | same as the kubelet |
| kube-apiserver, kube-scheduler, kube-controller-manager, etcd | usually static Pods on control-plane nodes | `.log` files in `/var/log` on that node |
| kube-proxy | usually a DaemonSet | `.log` files in `/var/log` on each node |

Components that run in containers write to files under `/var/log`, bypassing the default logging path and the systemd journal. Reading the journal is covered in [System logs]({{ site.baseurl }}{% link _modules/07-01-logs.md %}) of the Linux course.

> **Note:** Kubernetes does **not** rotate those files. If you map a node directory into a component's Pod, make sure something rotates it: the node's `logrotate`, or your deployment tool. Clusters built by the `kube-up.sh` script rotate daily or when a file passes 100 MB.

If the kubelet is the problem, `kubectl logs` cannot help: the kubelet is the thing that serves logs. Go to the node, or use the node log query below.

## Reading a klog line

The components are written in Go and log through a library called **klog**. A traditional line looks like this:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>I1025</code><small>severity + date</small></span>
    <span class="part part--2"><code>00:15:15.525108</code><small>time</small></span>
    <span class="part part--3"><code>1</code><small>process</small></span>
    <span class="part part--4"><code>controller_utils.go:116]</code><small>source file : line</small></span>
    <span class="part part--plain"><code>"Pod status updated"</code><small>message</small></span>
    <span class="part part--plain"><code>pod="kube-system/kubedns" status="ready"</code><small>key=value pairs</small></span>
  </div>
  <figcaption>A structured klog line: a fixed header, a quoted message, then key=value pairs you can parse</figcaption>
</figure>

The first letter is the severity (`I` info, `W` warning, `E` error, `F` fatal) and the four digits are month and day. Older log calls print one free-form sentence instead of a message with keys.

> **Note:** the **output** of Kubernetes components is not covered by the API stability promise. Messages and formats can change in any release. Alert on metrics, and write log parsers that tolerate lines they do not know.

## Where the output goes

klog used to have flags that wrote files (`--log-dir`, `--log-file`, `--logtostderr`, and others). They were deprecated in v1.23 and removed in v1.26. Today a component **always writes to stderr** and whatever starts it decides where that goes: a shell redirect, a systemd unit, or the container runtime.

Where redirection is awkward (a distroless image, a Windows service) a small wrapper named `kube-log-runner` does it. It ships in node and server release archives, and as `/go-runner` in several Kubernetes base images.

| You want | Shell | `kube-log-runner` |
|---|---|---|
| stderr and stdout merged, to stdout | `2>&1` | no options (the default) |
| both into a file | `>>/var/log/comp.log 2>&1` | `-log-file=/var/log/comp.log` |
| a file and stdout | <code>2&gt;&amp;1 &#124; tee -a /var/log/comp.log</code> | `-log-file=/var/log/comp.log -also-stdout` |
| only stdout into a file | `>/var/log/comp.log` | `-log-file=/var/log/comp.log -redirect-stderr=false` |

## Structured, contextual and JSON logs

| Feature | Stage | What it gives you |
|---|---|---|
| **Structured logging** | beta since v1.23 | a message plus key=value pairs, so tools can extract fields. Not every call site is converted yet: a parser must handle both styles |
| **Contextual logging** | beta since v1.30, on by default (gate `ContextualLogging`) | callers can attach context such as a `logger` name or extra keys, so lines carry information the function that logged them did not know |
| **JSON format** | alpha since v1.19 | `--logging-format=json` swaps the klog text for one JSON object per line |

A JSON line from the docs carries these keys: `ts` (Unix time as a float), `msg`, `v` (verbosity, info lines only) and `err` (error lines), plus the structured fields. The kube-apiserver, kube-controller-manager, kube-scheduler and kubelet support it. Two cautions apply: field names and serialization can still change, and not every line is JSON (start-up output is not). Parse defensively here too.

## Verbosity

The `-v` flag sets how chatty a component is. `-v=0` logs only the most important events, and each increase adds less severe, more detailed events: higher numbers mean more output, so turn them up only while debugging and back down afterwards. For the kubelet the same setting lives in its configuration file:

```yaml
apiVersion: kubelet.config.k8s.io/v1beta1
kind: KubeletConfiguration
logging:
  format: text
  verbosity: 2
```

## Asking a node for its logs

The **node log query** feature lets you fetch the logs of a node's services through the API server, without logging in to the node. It is stable since v1.36 and on (the `NodeLogQuery` gate is locked). What remains is a kubelet setting: `enableSystemLogHandler` must be true on the node. Leave it off except while debugging.

```
$ kubectl get --raw "/api/v1/nodes/worker-1/proxy/logs/?query=kubelet"
$ kubectl get --raw "/api/v1/nodes/worker-1/proxy/logs/?query=kubelet&pattern=error"
```

| Query option | Meaning |
|---|---|
| `query` | the service name or file to read (required) |
| `pattern` | keep only entries matching this Perl-compatible regular expression |
| `sinceTime`, `untilTime` | RFC 3339 timestamps bounding the entries |
| `tailLines` | return only the last N lines (default is everything) |
| `boot` | entries from one specific system boot |

For a service name the kubelet asks the node's native logger first (journald on Linux), and if that is missing it looks for `/var/log/<service>`, `/var/log/<service>.log` or `/var/log/<service>/<service>.log`. You can also read a file under `/var/log` by naming it in `query`.

> **Note:** the request goes through the node's `proxy` subresource. Permission on `nodes/proxy`, even plain `get`, opens powerful kubelet APIs, including running commands in any container on that node. Grant it sparingly; access control is the subject of the Access control section.

> **Key idea:** Kubernetes components write to stderr and something else decides where it lands: the journal for the kubelet and runtime, files in `/var/log` for the control plane. Turn verbosity up only to debug, parse defensively, and use node log query when the node itself is the suspect.
