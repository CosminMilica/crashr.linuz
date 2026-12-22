---
title: "Priority classes"
order: 1
level: eviction
summary: "How a PriorityClass gives a Pod an integer priority, the built-in system classes, the global default, and how priority orders the scheduling queue."
topics: ["PriorityClass", "priorityClassName", "globalDefault", "system-node-critical"]
takeaways:
  - "A PriorityClass maps a name to an integer; the Pod names the class and admission copies the number into `spec.priority`."
  - "Your classes may go up to 1,000,000,000; the two `system-` classes sit above, so never borrow them for applications."
  - "Without `globalDefault` a Pod gets priority `0`, and changing or deleting classes never rewrites existing Pods."
  - "Priority orders the scheduling queue and is independent of QoS: a BestEffort Pod can have a very high priority."
  - "Limit who may use high priorities with a ResourceQuota scoped to a PriorityClass, and keep to three or four classes."
---

## Why Pods need a rank

When a cluster is full, something has to give. Without any ranking, a throwaway batch Pod and your checkout API compete on equal terms, and whoever arrives first keeps the space. **Priority** is the number that says "this Pod matters more than that one". Kubernetes uses it in three places:

| Where | What priority decides |
|---|---|
| the scheduling queue | which pending Pod the scheduler looks at first |
| preemption | which running Pods may be removed to make room for a pending one (next module) |
| node-pressure eviction | which Pods the kubelet removes first when a node runs short (later in this section) |

You do not write the number in your Pod. You create a **PriorityClass**, which maps a name to a number, and the Pod names the class.

## The PriorityClass object

A PriorityClass is cluster-scoped (it has no namespace). Only `value` is required.

```yaml
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: shop-critical
value: 100000
globalDefault: false
description: "Customer-facing services that must keep running."
---
apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: shop-batch
value: 1000
description: "Reports and clean-up jobs that can wait."
```

| Field | Meaning |
|---|---|
| `value` | the integer priority; higher wins |
| `globalDefault` | if `true`, Pods that name no class get this value; only one class may be the global default |
| `description` | free text that tells people when to use the class |
| `preemptionPolicy` | `PreemptLowerPriority` (default) or `Never` (next module) |

The name must be a valid DNS subdomain name and must not start with `system-`; that prefix is for built-in classes. Look at your classes with:

```
kubectl get priorityclass
```

(`pc` is the short name.)

### What numbers you may use

Your classes may use any 32-bit integer up to and including 1,000,000,000. Negative values are allowed and rank below the default. Anything larger is reserved for the two classes Kubernetes ships for critical system Pods.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 132" role="img" aria-label="The priority scale from low to high in four boxes. Negative values rank below the default. Zero is the priority of Pods with no class when there is no global default. Values from 1 to 1,000,000,000 are for your own classes. Values 2,000,000,000 and 2,000,001,000 belong to system-cluster-critical and system-node-critical. An arrow below runs left to right and is labelled higher priority wins.">
    <defs><marker id="prc-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--muted"><rect x="2" y="2" width="170" height="60" rx="8" /><text x="87" y="22">negative</text><text x="87" y="44">below default</text></g>
    <g class="node node--muted"><rect x="192" y="2" width="170" height="60" rx="8" /><text x="277" y="22">0</text><text x="277" y="44">no class set</text></g>
    <g class="node node--proc"><rect x="382" y="2" width="170" height="60" rx="8" /><text x="467" y="22">1 to 1 billion</text><text x="467" y="44">your classes</text></g>
    <g class="node node--call"><rect x="572" y="2" width="168" height="60" rx="8" /><text x="656" y="22">2.0 billion +</text><text x="656" y="44">system classes</text></g>
    <path class="edge" d="M2 92H738" marker-end="url(#prc-head)" />
    <text class="edge-label" x="370" y="118">higher priority wins</text>
  </svg>
  <figcaption>The priority scale: your classes sit between the default and the two built-in system classes</figcaption>
</figure>

The two built-in classes are always there:

| Class | Value | For |
|---|---|---|
| `system-cluster-critical` | 2000000000 | add-ons the whole cluster depends on, such as cluster DNS |
| `system-node-critical` | 2000001000 | components a node cannot work without |

> **Note:** Do not borrow these two for your own application. They sit above every class you can create, so a Pod that uses one can push out any ordinary Pod.

## Using a class

Put `priorityClassName` in the Pod template of the workload, not on a bare Pod:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: checkout
spec:
  replicas: 3
  selector:
    matchLabels:
      app: checkout
  template:
    metadata:
      labels:
        app: checkout
    spec:
      priorityClassName: shop-critical
      containers:
        - name: checkout
          image: nginx:1.29
          resources:
            requests:
              cpu: 200m
              memory: 256Mi
```

When the Pod is created, the **Priority admission controller** looks up the class and writes the number into `spec.priority`. You read that field, you do not set it. If the class does not exist, the Pod is rejected, so create classes before the workloads that use them.

> **Note:** Static Pods are the exception: they do not support `priorityClassName`. Set `spec.priority` in the static Pod's file instead (the Pods module covers static Pods).

## The default and what it does not change

A Pod with no `priorityClassName` gets the value of the class marked `globalDefault: true`. If no class is marked, its priority is `0`.

Changing classes later never rewrites Pods that already exist:

| Change | Effect on existing Pods | Effect on new Pods |
|---|---|---|
| add a class with `globalDefault: true` | none | Pods created after this get its value |
| delete a class | keep their number | Pods naming the class are rejected |

So a cluster upgraded from a time without priorities simply has every old Pod at `0`.

## Priority orders the queue

The scheduler keeps pending Pods in a queue sorted by priority. A higher-priority Pod is tried first, so when space is tight it gets the free room before a lower one does. If the high-priority Pod cannot be placed (say it needs a label no node has), the scheduler does not wait: it goes on to the next Pod in the queue.

Priority is not the same thing as QoS class. QoS (the Pod lifecycle section) comes from requests and limits; priority comes from the class you pick. The two are independent, and you can have a BestEffort Pod with a very high priority. Pod groups that are scheduled together carry their own priority, which the Workloads and gang scheduling section covers.

## Keep high priorities scarce

Priority is power: a Pod with a high class can force others out. In a cluster where not every user is trusted, someone could create Pods at the top of the range and push everybody else away. The defence is a ResourceQuota scoped to a PriorityClass, so each namespace can only create so many Pods at each priority (the Requests, limits & quotas section shows the `scopeSelector`). Inside a team, the rule is the same: three or four well-named classes, not one per service.

A reasonable starting set:

| Class | Value | Use |
|---|---|---|
| `shop-critical` | 100000 | user-facing services |
| `shop-default` (global default) | 10000 | everything else |
| `shop-batch` | 1000 | jobs that can wait or be restarted |

> **Key idea:** A PriorityClass turns a name into an integer, the Priority admission controller copies it into the Pod, and the scheduler, preemption and the kubelet all rank Pods by it; your range is up to 1 billion, and the system classes sit above.
