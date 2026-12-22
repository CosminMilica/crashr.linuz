---
title: "Control loops"
order: 3
level: architecture
summary: "The controller pattern behind everything in Kubernetes: desired versus current state, how a controller acts through the API server, and how this gives you self-healing."
topics: ["controller", "desired state", "Job controller", "self-healing"]
takeaways:
  - "A controller compares `spec` with reality and asks the API server for changes, forever, like a thermostat."
  - "Most controllers create other objects instead of touching containers; the Job controller creates Pods and others do the rest."
  - "Many small controllers are on purpose: one failing stops one loop, and each manages only objects linked by owner references."
  - "Self-healing is just controllers: the kubelet restarts containers, ReplicaSets replace Pods, the node controller evicts."
  - "Healing has limits: Kubernetes restarts a crashing container but cannot fix the bug that makes it crash."
---

## A thermostat for your cluster

A **control loop** never stops and keeps a system near a target. A thermostat is the classic example. You set a temperature: that is the **desired state**. The room has a real temperature: the **current state**. The thermostat does nothing clever; it compares the two and switches heating on or off to bring the current state closer to the desired one.

A Kubernetes **controller** is that loop for cluster objects. It watches the state of the cluster through the API server and makes or requests changes where the two states differ. Each controller works on at least one kind of object, and those objects have a `spec` field that holds the desired state. The controller's job is to move reality toward the spec.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 200" role="img" aria-label="The loop of a controller in four steps. Step 1: read the desired state from the objects it watches. Step 2: compare it with the current state. Step 3: if they differ, ask the API server to create, update or delete objects. Step 4: write the result back to the status of the object. Then the loop starts again, never ending.">
    <defs><marker id="loop-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M280 45H440" marker-end="url(#loop-head)" />
    <path class="edge" d="M570 70V120" marker-end="url(#loop-head)" />
    <path class="edge" d="M440 145H280" marker-end="url(#loop-head)" />
    <path class="edge" d="M150 120V70" marker-end="url(#loop-head)" />
    <text class="edge-label" x="360" y="32">watch</text>
    <text class="edge-label" x="610" y="98">differs</text>
    <text class="edge-label" x="360" y="132">changes</text>
    <text class="edge-label" x="110" y="98">status</text>
    <g class="node node--proc"><rect x="20" y="20" width="260" height="50" rx="8" /><text x="150" y="45">1 read desired state</text></g>
    <g class="node node--call"><rect x="440" y="20" width="260" height="50" rx="8" /><text x="570" y="45">2 compare with current</text></g>
    <g class="node node--ok"><rect x="440" y="120" width="260" height="50" rx="8" /><text x="570" y="145">3 act via API server</text></g>
    <g class="node node--muted"><rect x="20" y="120" width="260" height="50" rx="8" /><text x="150" y="145">4 write status back</text></g>
  </svg>
  <figcaption>The loop has no end state: it runs for as long as the controller does</figcaption>
</figure>

## Acting through the API server

Most controllers do not touch containers. They send messages to the API server, and the side effects happen elsewhere. The Job controller is the textbook case. A Job is an object that runs one or more Pods to do a task and then stops:

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: nightly-report
spec:
  completions: 1
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: report
          image: busybox:1.37
          command: ["sh", "-c", "echo building report && sleep 5"]
```

When the Job controller sees this new object, it works out that somewhere in the cluster the right number of Pods must be running, and it asks the API server to **create** them. It does not run a container itself. Then other components react to the new Pods: the scheduler picks a node, a kubelet starts the containers. The desired state of the Job is "finished", and each step brings the real state closer. At the end the Job controller **updates the Job object** to mark it finished, which is the same as a thermostat turning on a light when the room reaches the target.

Two ideas to take from it:

- Controllers read and write only through the API server, so every decision is visible as a change to an object.
- A controller reports back. Other loops read that report and act on it in turn.

### Direct control

Some loops must change things outside the cluster. A controller that keeps enough nodes in the cluster needs something outside the cluster to create machines. Such a controller still reads its desired state from the API server, but then talks straight to an external system, and reports the new current state back to the API server. This is how the control plane works with IP address management, storage services and cloud provider APIs: by being extended with controllers (see the Extending Kubernetes section). The cloud-specific ones are in the Cloud controllers module.

## Many small controllers

Kubernetes is designed with many simple controllers instead of one big one. Usually a controller treats one kind of object as the desired state and manages a different kind to make it happen. The Job controller tracks Job objects to find new work, and Pod objects to run the work and notice that it is done. Something else creates the Jobs; the Job controller creates the Pods.

Small controllers are easier to understand, and since they can fail, it matters that a failure only stops one loop. There is no stable "finished" state for a whole cluster either: it keeps changing, failures keep happening and loops keep fixing them. That is fine, as long as the controllers run and can make changes.

> **Note:** several controllers may create the same kind of object. Deployments and Jobs both create Pods, yet the Job controller does not delete the Pods of a Deployment. Each controller pays attention only to the objects linked to the one that controls it, by labels and owner references (see the Objects & metadata section).

## Where controllers run

| Kind | Where it runs | Examples |
|---|---|---|
| **Built-in** | inside `kube-controller-manager`, a control plane component | Deployment, Job, DaemonSet, namespace, PersistentVolume controllers |
| **Cloud-specific** | inside `cloud-controller-manager` | node, route, service controllers (the next module) |
| **Your own, or third-party** | as Pods in the cluster, or outside it entirely | operators, GitOps controllers, autoscalers |

A resilient control plane means that if a built-in controller fails, another part of the control plane takes over. How that hand-over works is in the Leases module. You can write your own controller too; run it as a set of Pods or outside Kubernetes, whichever fits what it does.

## Self-healing is controllers

The loops are what the project calls **self-healing**. Nobody wrote a recovery procedure for each failure; the declared state simply is not true any more, and a loop acts.

| Failure | Who reacts | Result |
|---|---|---|
| a container crashes | kubelet, following the Pod's `restartPolicy` | the container is restarted |
| a Pod of a Deployment or StatefulSet disappears | ReplicaSet, Deployment and StatefulSet controllers | a replacement Pod is created to keep the replica count |
| a DaemonSet Pod fails | DaemonSet controller | a replacement is created for the same node |
| a node with a PersistentVolume dies | PersistentVolume controller, with the scheduler and kubelet | the volume can be attached to a new Pod on another node |
| a Pod behind a Service fails | the Service machinery | it is removed from the Service's endpoints, so traffic goes only to healthy Pods |
| a node itself fails | node controller, plus a node autoscaler if you run one | Pods are evicted and rescheduled; the node can be replaced |

Healing has limits. If a persistent volume itself becomes unavailable, you may have to step in. And Kubernetes restarts a crashing container, but it cannot fix the bug that makes it crash.

> **Key idea:** a controller is a never-ending loop that compares the `spec` of objects with reality and asks the API server for changes, then writes the outcome back; the cluster heals itself because these loops keep running.
