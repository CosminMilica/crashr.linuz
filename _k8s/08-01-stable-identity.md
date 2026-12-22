---
title: "Stable identity"
order: 1
level: stateful-daemon
summary: "What a StatefulSet adds to a set of Pods: a numbered name that survives rescheduling, a DNS name per Pod through a headless Service, and the labels that point at one Pod."
topics: ["StatefulSet", "ordinal", "headless Service", "serviceName"]
takeaways:
  - "Use a StatefulSet when peers address each other by name: Pods are `queue-0`, `queue-1`, numbered from 0."
  - "A rebuilt Pod keeps its name and DNS record, but its IP address will usually change."
  - "You create the headless Service (`clusterIP: None`) yourself, and `serviceName` points at it; each Pod then gets its own DNS name."
  - "The controller labels each Pod with `statefulset.kubernetes.io/pod-name`, so a Service can select exactly one Pod."
  - "A StatefulSet gives identity, not data safety: it does not replicate, elect a leader or back up."
---

## Pods that are not interchangeable

The Pods of a Deployment are cattle: any one can be killed, and its replacement gets a new random name and a new IP. That is fine for a web frontend. It is wrong for a database node, a queue broker or a cache that other servers address one by one. Those programs need three things to stay the same when a Pod is rebuilt:

- a **name** that other servers can write in a config file,
- a **network address** that follows that name,
- the **data** that the name owns (the next module covers it).

A **StatefulSet** is the workload kind that gives each Pod such an identity. It looks like a Deployment, but it creates Pods itself, without ReplicaSets, and numbers them.

| | Deployment | StatefulSet |
|---|---|---|
| Pod names | random suffix (`web-7d9c5-x2k4p`) | name and number (`queue-0`, `queue-1`) |
| A Pod is rebuilt | new name, new identity | same name, same identity |
| Network address | one Service for all Pods | one DNS name per Pod, plus a Service name |
| Storage | shared, or none | one volume per Pod |
| Start and stop | all at once | in order, one by one |

> **Note:** a StatefulSet gives identity, not data safety. It does not copy data between Pods, elect a leader or back anything up. Replication is the job of the application (or of an operator that manages it).

## The smallest working example

This story runs through the whole section: a three-node Redis `queue` in the namespace `shop`. Two objects belong together, a headless Service and the StatefulSet.

```yaml
apiVersion: v1
kind: Service
metadata:
  name: queue
  labels:
    app: queue
spec:
  clusterIP: None
  selector:
    app: queue
  ports:
    - name: redis
      port: 6379
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: queue
spec:
  serviceName: queue
  replicas: 3
  selector:
    matchLabels:
      app: queue
  template:
    metadata:
      labels:
        app: queue
    spec:
      containers:
        - name: redis
          image: redis:7.4
          command: ["redis-server", "--appendonly", "yes"]
          ports:
            - name: redis
              containerPort: 6379
          volumeMounts:
            - name: data
              mountPath: /data
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOncePod"]
        resources:
          requests:
            storage: 1Gi
```

| Part | Role |
|---|---|
| `clusterIP: None` | makes the Service **headless**: it has no virtual IP, and DNS answers with the addresses of the Pods themselves (Services are explained in the Services section) |
| `serviceName: queue` | names the Service that owns the DNS domain of the Pods |
| `selector` and `template.metadata.labels` | must match, as in a Deployment; a mismatch is rejected |
| `volumeClaimTemplates` | one volume per Pod, see the next module |

The Service must exist before the StatefulSet, and you create it yourself: the StatefulSet controller never makes it. The name of a StatefulSet must be a valid DNS label (lowercase letters, digits and `-`, at most 63 characters), a bit stricter than most objects.

## Ordinals and names

With N replicas, the Pods get the **ordinal** numbers 0 to N-1, and each Pod is named `<statefulset name>-<ordinal>`. The example makes `queue-0`, `queue-1` and `queue-2`. The Pod's hostname is the same string. If `queue-1` dies, or its node does, the controller creates a new Pod with the name `queue-1`. Nothing else about the Pod is promised to stay: its IP address will usually change, and only the name and the DNS record that goes with it stay put.

By default numbering starts at 0. The optional field `spec.ordinals.start` shifts it, so `start: 5` with 3 replicas gives ordinals 5, 6 and 7. It is stable and needs no feature gate.

## A DNS name for every Pod

The headless Service turns the Pod names into DNS names. Each Pod gets a record of this form:

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>queue-1</code><small>Pod name</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--2"><code>queue</code><small>serviceName</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--3"><code>shop</code><small>namespace</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--4"><code>svc</code><small>fixed</small></span>
    <span class="part part--plain"><code>.</code><small></small></span>
    <span class="part part--1"><code>cluster-domain.example</code><small>cluster domain</small></span>
  </div>
  <figcaption>The DNS name of the second Pod of the queue StatefulSet in namespace shop</figcaption>
</figure>

The Service name itself (`queue.shop.svc...`) resolves to the addresses of all ready Pods. A client that wants one specific node, for example a replica that must connect to the primary, uses the name with the Pod part: `queue-0.queue.shop.svc...`. The cluster domain is `cluster.local` unless the cluster was built with another one.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 180" role="img" aria-label="A headless Service named queue, with no cluster IP, resolves in DNS to three Pods: queue-0.queue.shop.svc, queue-1.queue.shop.svc and queue-2.queue.shop.svc.">
    <defs><marker id="sid-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--call"><rect x="20" y="72" width="250" height="36" rx="6" /><text x="145" y="90">Service queue (no IP)</text></g>
    <g class="node node--proc"><rect x="390" y="10" width="290" height="36" rx="6" /><text x="535" y="28">queue-0.queue.shop.svc</text></g>
    <g class="node node--proc"><rect x="390" y="72" width="290" height="36" rx="6" /><text x="535" y="90">queue-1.queue.shop.svc</text></g>
    <g class="node node--proc"><rect x="390" y="134" width="290" height="36" rx="6" /><text x="535" y="152">queue-2.queue.shop.svc</text></g>
    <path class="edge" d="M270 90H330V28H388" marker-end="url(#sid-head)" />
    <path class="edge" d="M270 90H388" marker-end="url(#sid-head)" />
    <path class="edge" d="M270 90H330V152H388" marker-end="url(#sid-head)" />
  </svg>
  <figcaption>A headless Service has no virtual IP: DNS returns the Pod addresses, and each Pod also has its own name</figcaption>
</figure>

> **Note:** DNS answers that said "no such name" are cached for a short time. If a client looks up `queue-3` before the Pod exists, it may keep getting "not found" for a few seconds after the Pod starts (CoreDNS caches for 30 seconds by default). Clients that need Pods the moment they appear should retry, watch the API, or lower the cache time of the cluster DNS.

## Labels that point at one Pod

The controller adds two labels to every Pod it creates:

| Label | Value | Use it to |
|---|---|---|
| `statefulset.kubernetes.io/pod-name` | the Pod name, `queue-1` | write a Service that selects exactly one Pod, for example to expose only the primary |
| `apps.kubernetes.io/pod-index` | the ordinal, `1` | filter logs and metrics by index, or route to a given number |

The index label is stable and always on. Both are ordinary labels, so `kubectl get pods -l apps.kubernetes.io/pod-index=0` lists the first Pod of every StatefulSet in the namespace.

> **Key idea:** a StatefulSet numbers its Pods from 0, keeps each name when a Pod is rebuilt, and, with a headless Service you create, gives every Pod its own DNS name; it provides identity, and the application must handle the replication.
