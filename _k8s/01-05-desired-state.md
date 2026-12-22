---
title: "Desired state"
order: 5
level: what-is-kubernetes
summary: "The idea behind everything in Kubernetes: you declare a desired state, controllers run a watch-compare-act loop, and the cluster keeps correcting drift."
topics: ["desired state", "controller", "reconciliation", "declarative"]
takeaways:
  - "You declare a spec; controllers compare it with status and act on the difference, forever."
  - "Loops compare states, not events: a controller that was down just fixes the gap when it returns."
  - "Imperative commands are for experiments; files applied with `kubectl apply` are for anything that lasts."
  - "Hand edits drift: the next apply of the file puts `replicas` back to what the file says."
  - "`apply` returns when the object is stored; wait with `kubectl rollout status` or `kubectl wait`."
---

## Declare, then converge

In most systems you issue commands: start this, stop that. In Kubernetes you **declare** a state ("three copies of this container") and the cluster works until it is true, then keeps it true. The declared state is the **spec** of an object. What is true right now is its **status**.

The parts that close the gap are **controllers**: small programs, each in charge of one kind of object, that run the same loop forever.

<figure class="flow" style="--w: 740px">
  <svg viewBox="-2 -2 742 120" role="img" aria-label="The control loop. A controller reads the desired state, which is the spec of an object, compares it with the actual state, acts by creating or deleting objects, and the world changes. The actual state, which is the status, is observed again by the controller, and the loop repeats.">
    <defs><marker id="des-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="0" y="10" width="150" height="54" rx="8" /><text x="75" y="29">desired state</text><text x="75" y="51">spec</text></g>
    <g class="node node--call"><rect x="190" y="10" width="150" height="54" rx="8" /><text x="265" y="29">controller</text><text x="265" y="51">compare</text></g>
    <g class="node node--muted"><rect x="380" y="10" width="150" height="54" rx="8" /><text x="455" y="29">act</text><text x="455" y="51">create, delete</text></g>
    <g class="node node--ok"><rect x="570" y="10" width="150" height="54" rx="8" /><text x="645" y="29">actual state</text><text x="645" y="51">status</text></g>
    <path class="edge" d="M150 37H188" marker-end="url(#des-head)" />
    <path class="edge" d="M340 37H378" marker-end="url(#des-head)" />
    <path class="edge" d="M530 37H568" marker-end="url(#des-head)" />
    <path class="edge" d="M645 64V102H265V66" marker-end="url(#des-head)" />
    <text class="edge-label" x="455" y="92">observe, then compare again</text>
  </svg>
  <figcaption>The loop never ends: the controller keeps comparing what you asked for with what it sees</figcaption>
</figure>

For the `web` Deployment from the last lesson, a pass of the loop goes like this:

1. Spec says 3 Pods. Controllers observe 3 running. Nothing to do.
2. A node dies and one Pod disappears. Observed: 2.
3. The controller sees 2 where 3 are wanted, and creates one Pod object.
4. The scheduler places it, a kubelet starts it, status shows 3 again.

Nobody pressed a button. You can watch it yourself: list the Pods, delete one, and list again.

```
kubectl get pods -n shop -l app=web
kubectl delete pod <pod-name> -n shop
kubectl get pods -n shop -l app=web
```

The deleted Pod is gone, and a new one with a different name stands in its place.

## Why this design

| Property | What it gives you |
|---|---|
| Compares states, not events | if a controller was down for a minute, it just looks at the difference when it returns and fixes it: nothing has to be replayed |
| Many small loops | each controller owns one job (ReplicaSets, Nodes, Jobs...), so they are simple, independent and replaceable |
| No central script | no "do A, then B, then C" workflow to break halfway: any partial progress is just a new starting state |
| Everything through the API | the desired state is data you can read, diff, store in Git and review |

You can write controllers of your own too, for your own kinds of object (the Extending Kubernetes section). The Cluster architecture section opens the built-in ones.

## Two ways to talk to it

There are two styles to reach a desired state:

| Style | Example | Good for | Weak spot |
|---|---|---|---|
| **Imperative** commands | `kubectl create deployment web --image=nginx:1.29 --replicas=3 -n shop`, `kubectl scale deployment web --replicas=5 -n shop` | learning, one-off experiments | nothing records what you wanted, and running it twice may fail or differ |
| **Declarative** files | `kubectl apply -f web.yaml` | anything that lasts | none worth the name: you review a file, not a command |

For real workloads, keep manifests in version control and use `kubectl apply`. This is also what lets GitOps tools take over the applying (see [the GitOps course]({{ site.baseurl }}{% link _gitops/01-04-the-gitops-loop.md %})). The Objects & metadata section compares the styles in full.

> **Note:** the loop makes hand edits fragile. If you `kubectl scale` to 5 while the file still says 3, the next `kubectl apply -f web.yaml` puts it back to 3. The same goes for Pods you delete or edit: change the object that owns them, and keep that object's file in step.

## apply returns before the work is done

`kubectl apply` finishes when the API server has accepted and stored the object. That says nothing yet about Pods. Moving the cluster to that state takes time, so scripts must wait for the result:

```
kubectl apply -f web.yaml
kubectl rollout status deployment/web -n shop
kubectl wait --for=condition=Available deployment/web -n shop --timeout=120s
```

The first waits until the Deployment's rollout completes, the second until its `Available` condition is true. Either exits non-zero on timeout, which fails a pipeline step.

> **Key idea:** you write the desired state (spec); controllers continuously compare it with the actual state (status) and act on the difference, so the cluster heals itself and you manage it by changing declared data, not by issuing steps.
