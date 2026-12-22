---
title: "Lifecycle hooks"
order: 5
level: containers
summary: "Running code when a container starts or just before it stops: postStart and preStop, the exec, httpGet and sleep handlers, the grace period budget, at-least-once delivery and custom stop signals."
topics: ["postStart", "preStop", "sleep", "stopSignal"]
takeaways:
  - "`postStart` runs beside your process, not before it, and a failing hook kills the container; use an init container for ordering."
  - "`preStop` runs before the stop signal and shares one `terminationGracePeriodSeconds` with shutdown, so raise it for a long hook."
  - "`sleep` is the simplest `preStop`: it needs no shell or tools in the image."
  - "`preStop` is not called when the container crashes, and hooks run at least once, so make them idempotent."
  - "Hook failures show as `FailedPostStartHook` or `FailedPreStopHook` events in `kubectl describe pod`, not in logs."
---

## Two hooks

Containers can react to two events in their life. You attach a **handler** to the event in the container's `lifecycle` field, and the kubelet runs it.

| Hook | When it runs | Typical use |
|---|---|---|
| `postStart` | right after the container is created | register with something, warm a cache, write a marker file |
| `preStop` | right before the container is told to stop | finish in-flight work, deregister, save state, wait a few seconds for traffic to drain |

A third setting, `stopSignal`, is not a hook but sits next to them: it picks the signal used to stop the container (see the end of this module).

Neither hook gets any arguments. A hook is **not** a replacement for what the container's own process does at start and exit; it is for work the process cannot or should not do itself.

## Handlers

Each hook uses exactly one of these handlers:

| Handler | What it does | Where it runs |
|---|---|---|
| `exec` | runs a command inside the container, in its namespaces and cgroups (so its CPU and memory count against the container) | in the container |
| `httpGet` | sends an HTTP request to a path and port | the kubelet sends it to the container |
| `sleep` | waits for a number of seconds | the kubelet |
| `tcpSocket` | opens a TCP connection | the kubelet; deprecated for hooks: avoid it |

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-api
spec:
  terminationGracePeriodSeconds: 45
  containers:
    - name: api
      image: nginx:1.29
      lifecycle:
        postStart:
          exec:
            command: ["sh", "-c", "echo started > /tmp/started"]
        preStop:
          sleep:
            seconds: 10
```

`sleep` is the simplest `preStop`. It needs no shell and no tools in the image, which matters for minimal images that contain only one binary.

## postStart: runs beside your process

The kubelet fires `postStart` as soon as the container is created. It does **not** wait for your process to be ready, and it does not run before it: the two start at the same time, so the hook may run before, during or after the application's startup.

- Do not use `httpGet` for `postStart`: nothing guarantees the server is listening yet.
- The container does not reach `Running` until the hook finishes. A hook that hangs keeps it stuck.
- If the hook fails, the container is **killed** and the restart policy decides what happens next, which may give you a restart loop.

If you need ordering ("do X before the app starts"), use an init container (Pods section) instead of a hook.

## preStop: part of the grace period

When a Pod is deleted, or a container is stopped for another reason (a failing liveness or startup probe, preemption, resource pressure), the kubelet runs `preStop` first. The stop signal is sent only after the hook returns.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 150" role="img" aria-label="Order of events when a container stops. First the preStop hook runs, then the stop signal SIGTERM is sent, then the application shuts down, and if it is still running when the grace period ends it receives SIGKILL. One bracket under all four steps shows that terminationGracePeriodSeconds is a single countdown that started before the hook.">
    <defs><marker id="hook-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="1" y="10" width="150" height="44" rx="8" /><text x="76" y="32">preStop</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="120" height="44" rx="8" /><text x="261" y="32">SIGTERM</text></g>
    <g class="node node--ok"><rect x="371" y="10" width="170" height="44" rx="8" /><text x="456" y="32">app shuts down</text></g>
    <g class="node node--muted"><rect x="591" y="10" width="148" height="44" rx="8" /><text x="665" y="32">SIGKILL</text></g>
    <path class="edge" d="M151 32H201" marker-end="url(#hook-head)" />
    <path class="edge" d="M321 32H371" marker-end="url(#hook-head)" />
    <path class="edge" d="M541 32H591" marker-end="url(#hook-head)" />
    <path class="edge" d="M1 80V100H739V80" />
    <text class="edge-label" x="370" y="124">terminationGracePeriodSeconds: one countdown for all four steps</text>
  </svg>
  <figcaption>The hook, the shutdown and the kill all share the same grace period, which starts counting before the hook runs</figcaption>
</figure>

The budget is **one number** for hook plus shutdown. With `terminationGracePeriodSeconds: 60`, a hook that takes 55 seconds leaves the application only 5 seconds, so an app that needs 10 will be killed in the middle of its shutdown. When you add a long `preStop`, raise the grace period to cover both. If a hook hangs, the Pod stays `Terminating` until the grace period runs out, and then the container is killed.

Keep hooks short, except where the work really is the point (saving state before exit).

> **Note:** `preStop` is not called when the container crashes or exits by itself, only when the kubelet stops it. Never depend on it for cleanup that must happen every time.

The full termination sequence, including how the Pod leaves the Service endpoints, is in the Pods section.

## At least once, not exactly once

A hook is delivered **at least once**. Usually that means once. But if the kubelet restarts while it is sending a hook, the hook may be sent again. Write handlers so that running them twice is harmless (idempotent). If an `httpGet` receiver is down, there is no retry.

## When a hook fails

The output of a hook is not shown in Pod events. A failure raises an event instead: `FailedPostStartHook` or `FailedPreStopHook`. Run `kubectl describe pod shop-api` and read the **Events** table at the bottom: the message holds the command and the error. A failed `postStart` also shows `Killing` and a back-off message as the container restarts.

If you need to see what a hook did, have it write a file on a volume or send its result somewhere you can read.

## Choosing the stop signal

By default the runtime stops a container with `SIGTERM`, or with the signal that the image declares with its `STOPSIGNAL` instruction. A container can override that in `lifecycle.stopSignal`:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-worker
spec:
  os:
    name: linux
  containers:
    - name: worker
      image: busybox:1.37
      command: ["sleep", "3600"]
      lifecycle:
        stopSignal: SIGUSR1
```

Setting it requires `spec.os.name`, and valid signals depend on that OS (on Windows only `SIGTERM` and `SIGKILL`). The field is beta since v1.38 and on by default (it was alpha from v1.33), behind the feature gate `ContainerStopSignals`. When set, it wins over the image's `STOPSIGNAL`.

> **Key idea:** `postStart` runs beside your process and a failure kills the container; `preStop` runs before the stop signal and eats into the single grace period. Make both quick, repeatable and visible through events.
