---
title: "Deployments"
order: 5
level: containers-in-ci
summary: "How a Kubernetes Deployment turns a new image into running pods: declarative state, ReplicaSets, readiness probes, rolling-update limits and rollback."
topics: ["Deployment", "ReplicaSet", "readiness probe", "rollback"]
takeaways:
  - "Be declarative: the YAML in Git is the wanted state and `kubectl apply` is idempotent."
  - "Only a change in `spec.template` starts a rollout; changing `replicas` just scales."
  - "`maxSurge` adds pods above `replicas`; `maxUnavailable` lets some be missing; `1` and `0` is slowest and safest."
  - "Two versions run together during an update, and without a readiness probe a pod is ready at process start."
  - "Follow `kubectl apply` with `rollout status`; `rollout undo` is fast, but Git still names the bad version."
---

## Declare, do not command

Kubernetes runs your containers inside **Pods**, and a pod is the smallest unit it schedules. You rarely create pods yourself. The cluster architecture is in [Kubernetes in one page]({{ site.baseurl }}{% link _ctr/07-01-kubernetes-in-one-page.md %}); here we only need how a pipeline changes what runs.

There are two ways to tell a system what to do.

| Style | You say | Typical command | Problem in a pipeline |
|---|---|---|---|
| **Imperative** | the steps: "start 3 pods, then delete that one" | `kubectl run`, `kubectl scale`, `kubectl set image` | the result depends on the current state; running it twice may differ; nothing records what is wanted |
| **Declarative** | the end state: "3 pods of this image" | `kubectl apply -f deployment.yaml` | none: running it again changes nothing if the state already matches |

Pipelines should be declarative. The YAML in Git is the wanted state, `kubectl apply` is idempotent, and a controller in the cluster works until reality matches. That also gives you one place to read what is deployed and a Git history of who changed it. (GitOps, where the cluster pulls that state itself instead of the pipeline pushing it, is covered in the Continuous delivery section.)

## Pods, ReplicaSets, Deployments

Three objects stack on top of each other, and each adds one job.

<figure class="stack">
  <div class="stack-layer stack-layer--user">
    <div class="stack-head"><span class="stack-title">Deployment</span><span class="stack-mode">you write this</span></div>
    <ul><li>Holds the pod template, the replica count and the update strategy. Changing the template creates a new ReplicaSet and moves traffic over; it keeps old ones for rollback.</li></ul>
  </div>
  <div class="stack-layer stack-layer--kernel">
    <div class="stack-head"><span class="stack-title">ReplicaSet</span><span class="stack-mode">one per template version</span></div>
    <ul><li>Keeps exactly N pods of one template alive: replaces a pod that dies, adds one when you scale.</li></ul>
  </div>
  <div class="stack-layer stack-layer--hardware">
    <div class="stack-head"><span class="stack-title">Pod</span><span class="stack-mode">runs the containers</span></div>
    <ul><li>One or more containers that share network and storage. Disposable: if it dies it is replaced by a new one, not repaired.</li></ul>
  </div>
</figure>

A minimal Deployment, with the parts a pipeline touches:

```
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
  labels: { app: api }
spec:
  replicas: 3
  revisionHistoryLimit: 5
  progressDeadlineSeconds: 300
  selector:
    matchLabels: { app: api }
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  template:
    metadata:
      labels: { app: api }
    spec:
      containers:
        - name: api
          image: ghcr.io/org/app@sha256:9f3a...    # full digest in real use
          ports: [{ containerPort: 8080 }]
          readinessProbe:
            httpGet: { path: /healthz, port: 8080 }
            periodSeconds: 5
            failureThreshold: 3
          resources:
            requests: { cpu: 100m, memory: 128Mi }
            limits: { memory: 256Mi }
```

The deploy step of the pipeline changes one line (`image:`) and applies the file. Only a change in `spec.template` starts a rollout: changing `replicas` just scales. In practice the image line is edited by `kustomize edit set image`, by Helm values, or by a bot that commits the new digest.

Hardening the pod (security context, resource limits, policies) is covered in the container course's section on [pod security]({{ site.baseurl }}{% link _ctr/11-03-security-context.md %}).

## Rolling update

When the template changes, the Deployment creates a **new ReplicaSet** and shifts pods from the old set to it, in small steps. Two numbers set the pace: **maxSurge** (how many pods above the wanted count may exist) and **maxUnavailable** (how many below it may be missing). Both can be a number or a percentage.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 214" role="img" aria-label="A rolling update of 3 replicas with maxSurge 1 and maxUnavailable 0, in four steps. Step 1: three old pods. Step 2: a new pod is added, not ready yet, three old still serve. Step 3: the new pod is ready, one old pod is removed, and a second new pod starts. Step 4: all three pods are new and the old set is empty.">
    <text class="edge-label" x="60" y="16">step 1</text>
    <g class="node node--muted"><rect x="120" y="2" width="140" height="26" rx="6" /><text x="190" y="15">old</text></g>
    <g class="node node--muted"><rect x="280" y="2" width="140" height="26" rx="6" /><text x="350" y="15">old</text></g>
    <g class="node node--muted"><rect x="440" y="2" width="140" height="26" rx="6" /><text x="510" y="15">old</text></g>
    <text class="edge-label" x="60" y="76">step 2</text>
    <g class="node node--muted"><rect x="120" y="62" width="140" height="26" rx="6" /><text x="190" y="75">old</text></g>
    <g class="node node--muted"><rect x="280" y="62" width="140" height="26" rx="6" /><text x="350" y="75">old</text></g>
    <g class="node node--muted"><rect x="440" y="62" width="140" height="26" rx="6" /><text x="510" y="75">old</text></g>
    <g class="node node--call"><rect x="600" y="62" width="140" height="26" rx="6" /><text x="670" y="75">new: not ready</text></g>
    <text class="edge-label" x="60" y="136">step 3</text>
    <g class="node node--call"><rect x="120" y="122" width="140" height="26" rx="6" /><text x="190" y="135">new: starting</text></g>
    <g class="node node--muted"><rect x="280" y="122" width="140" height="26" rx="6" /><text x="350" y="135">old</text></g>
    <g class="node node--muted"><rect x="440" y="122" width="140" height="26" rx="6" /><text x="510" y="135">old</text></g>
    <g class="node node--ok"><rect x="600" y="122" width="140" height="26" rx="6" /><text x="670" y="135">new: ready</text></g>
    <text class="edge-label" x="60" y="196">step 4</text>
    <g class="node node--ok"><rect x="120" y="182" width="140" height="26" rx="6" /><text x="190" y="195">new</text></g>
    <g class="node node--ok"><rect x="280" y="182" width="140" height="26" rx="6" /><text x="350" y="195">new</text></g>
    <g class="node node--ok"><rect x="440" y="182" width="140" height="26" rx="6" /><text x="510" y="195">new</text></g>
  </svg>
  <figcaption>With maxUnavailable 0, an old pod is removed only after a new one reports ready, so capacity never drops</figcaption>
</figure>

| Setting | Effect |
|---|---|
| `maxSurge: 1`, `maxUnavailable: 0` | slowest, safest; capacity never dips; needs room for one extra pod |
| `maxSurge: 0`, `maxUnavailable: 1` | no extra capacity needed; briefly one pod short; use when the cluster is tight |
| `maxSurge: 25%`, `maxUnavailable: 25%` | the defaults; fast, with a small dip |
| `type: Recreate` | stop all old, then start new: downtime, but only one version ever runs; for apps that cannot run two versions at once (rare, avoid) |

Remember that **two versions run together during an update.** Database changes and API changes must work for both, so make them backward compatible first (expand, then contract). A pipeline cannot fix a breaking change with a clever rollout.

## Readiness: the gate that makes it safe

The rollout moves on when a new pod is **ready**, and only the **readiness probe** tells Kubernetes that. Without a probe, a pod is "ready" as soon as its process starts, so a crashing or still-loading app receives traffic and the update walks through every replica.

| Probe | Question | If it fails |
|---|---|---|
| **readiness** | can this pod take requests now? | removed from the Service endpoints; the rollout waits |
| **liveness** | is this process stuck for good? | the container is restarted |
| **startup** | has the slow start finished? | liveness and readiness wait for it |

Design the readiness endpoint to check what the pod needs to serve (its own warm-up, a database connection) but **not** every dependency of every dependency. A readiness check that calls three other services turns one outage into all pods going unready at once. Be careful with liveness probes too: a liveness check that fails because the database is down restarts healthy pods and makes the outage worse.

If new pods never become ready, the rollout stalls. The old pods keep serving, and after `progressDeadlineSeconds` the Deployment is marked as failed to progress. It does **not** undo itself.

## Waiting and rolling back

The deploy job should not finish when `kubectl apply` returns: that only means the API accepted the object. Make the pipeline wait for the result and fail if it does not come.

```
$ kubectl apply -f deployment.yaml
$ kubectl rollout status deployment/api --timeout=300s
$ kubectl rollout undo deployment/api      # back to the previous ReplicaSet
$ kubectl rollout history deployment/api   # list revisions
```

`rollout status` exits non-zero when the deadline passes, which turns the pipeline red. `rollout undo` points the Deployment back at the previous ReplicaSet, which still exists (that is what `revisionHistoryLimit` keeps), so it is fast. It reuses the old image reference, which is another reason to **keep old images in the registry** and deploy by digest.

> **Note:** after `rollout undo`, the YAML in Git still names the bad version, and the next deploy brings it back. In a GitOps flow, roll back by reverting the commit instead ([The GitOps loop]({{ site.baseurl }}{% link _gitops/01-04-the-gitops-loop.md %})). Automatic rollback on a failed rollout is a feature of delivery tools (Argo Rollouts, Flagger, a Helm `--atomic` upgrade) and not of the plain Deployment; see [Progressive delivery]({{ site.baseurl }}{% link _gitops/08-06-progressive-delivery.md %}).

> **Key idea:** declare the wanted state in Git, let the Deployment replace pods in small steps gated by a readiness probe, make the pipeline wait for `rollout status`, and keep the previous ReplicaSet and image so that rollback is one command.
