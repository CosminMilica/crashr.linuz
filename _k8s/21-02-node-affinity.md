---
title: "Node affinity"
order: 2
level: scheduling
summary: "Steering a Pod to nodes by their labels: node labels, nodeSelector, required and preferred node affinity, operators, weights, nodeName and the topology labels a Pod inherits."
topics: ["nodeSelector", "nodeAffinity", "node labels", "nodeName"]
takeaways:
  - "`nodeSelector` needs every label; node affinity adds `In`, `NotIn`, `Exists`, `Gt`, `Lt` and soft rules weighted 1 to 100."
  - "Several `nodeSelectorTerms` are ORed while expressions inside one term are ANDed; mixing them up is the classic affinity bug."
  - "`IgnoredDuringExecution` means the rule is checked only at scheduling time; relabelling a node later moves nothing."
  - "For isolation use label keys under `node-restriction.kubernetes.io/`, which a compromised kubelet cannot set on itself."
  - "`nodeName` skips the scheduler and its resource check, so a full node fails the Pod with `OutOfcpu` or `OutOfmemory`."
---

## Node labels

A node is an object with labels like any other (see the Objects section). Two kinds of labels matter for scheduling.

| Kind | Examples | Who sets it |
|---|---|---|
| Standard labels | `kubernetes.io/hostname`, `kubernetes.io/os`, `kubernetes.io/arch`, `topology.kubernetes.io/zone`, `topology.kubernetes.io/region` | the kubelet, and the cloud provider integration for zone and region |
| Your labels | `disktype=ssd`, `pool=batch` | you, with `kubectl label` |

```
$ kubectl label nodes worker-1 disktype=ssd
$ kubectl get nodes -L disktype,topology.kubernetes.io/zone
```

> **Note:** the values of the standard labels depend on the environment and are not guaranteed. For example `kubernetes.io/hostname` equals the node name on some platforms and not on others. Do not build logic on its exact value.

### Labels for isolation

If you use labels to keep sensitive workloads on certain nodes, choose keys that a node cannot write to itself. Otherwise a compromised kubelet could label itself and attract exactly the Pods you wanted to keep away. The `NodeRestriction` admission plugin stops a kubelet from setting or changing labels under the prefix `node-restriction.kubernetes.io/`. To use it, the Node authorizer and the plugin must be enabled, and your labels look like `example.com.node-restriction.kubernetes.io/pci-dss=true`. How the plugin works is in the Container & Kubernetes Security course: [Kubelet & nodes]({{ site.baseurl }}{% link _ctr/08-03-kubelet-and-nodes.md %}).

## nodeSelector

`nodeSelector` is the simplest rule: a map of labels, and the node must have every one of them (a filter).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: report-db
  labels:
    app: report-db
spec:
  nodeSelector:
    disktype: ssd
  containers:
  - name: db
    image: registry.k8s.io/pause:3.10
```

It has no way to say "or", "not" or "preferably". For those you need node affinity.

## Node affinity

Node affinity is `nodeSelector` with a richer language. It lives under `spec.affinity.nodeAffinity` and has two kinds of rule.

| Field | Kind | If no node matches |
|---|---|---|
| `requiredDuringSchedulingIgnoredDuringExecution` | hard (filter) | the Pod stays `Pending` |
| `preferredDuringSchedulingIgnoredDuringExecution` | soft (score) | the Pod is placed anyway, on a node that matches less |

`IgnoredDuringExecution` is part of both names and means what it says: the rule is checked when the Pod is scheduled. If the node's labels change later, a running Pod stays where it is.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: web
spec:
  affinity:
    nodeAffinity:
      requiredDuringSchedulingIgnoredDuringExecution:
        nodeSelectorTerms:
        - matchExpressions:
          - key: topology.kubernetes.io/zone
            operator: In
            values: ["zone-a", "zone-b"]
      preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 80
        preference:
          matchExpressions:
          - key: disktype
            operator: In
            values: ["ssd"]
      - weight: 20
        preference:
          matchExpressions:
          - key: pool
            operator: NotIn
            values: ["batch"]
  containers:
  - name: web
    image: nginx:1.29
```

This Pod must run in zone-a or zone-b. Among those nodes it likes SSD nodes (weight 80) and, a little, nodes that are not in the `batch` pool (weight 20).

### Operators

| Operator | The node matches when |
|---|---|
| `In` | the label's value is one of `values` |
| `NotIn` | the label is absent or its value is not in `values` (anti-affinity for nodes) |
| `Exists` | the label key is present (no `values`) |
| `DoesNotExist` | the label key is absent (no `values`) |
| `Gt` | the label value, read as an integer, is greater than the one value given |
| `Lt` | the label value, read as an integer, is less than the one value given |

`Gt` and `Lt` exist only for node affinity, not for Pod affinity. If the label value does not parse as an integer, the node does not match, and the Pod cannot go there. Besides `matchExpressions` (node labels), a term may use `matchFields` on node fields; the one you will see is `metadata.name`.

### How the pieces combine

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 215" role="img" aria-label="A frame around three boxes. The first box, nodeSelector, requires every label to match. It is joined by AND to the second box, required affinity, which needs any one of its terms to match; below it are two small boxes, term 1 and term 2, joined by OR, and the expressions inside each term are ANDed. After that comes the third box, preferred affinity, which only adds weights to the score.">
    <g class="node node--muted"><rect x="10" y="8" width="700" height="199" rx="10" /></g>
    <text class="edge-label" x="360" y="32">a node is feasible when both hard rules pass</text>
    <g class="node node--proc"><rect x="30" y="50" width="200" height="50" rx="6" /><text x="130" y="68">nodeSelector</text><text x="130" y="86">every label</text></g>
    <text class="edge-label" x="250" y="79">AND</text>
    <g class="node node--call"><rect x="270" y="50" width="200" height="50" rx="6" /><text x="370" y="68">required affinity</text><text x="370" y="86">any ONE term</text></g>
    <text class="edge-label" x="490" y="79">then</text>
    <g class="node node--muted"><rect x="510" y="50" width="180" height="50" rx="6" /><text x="600" y="68">preferred</text><text x="600" y="86">adds to score</text></g>
    <path class="edge" d="M320 100V128" />
    <path class="edge" d="M420 100V128" />
    <g class="node node--ok"><rect x="270" y="130" width="100" height="56" rx="6" /><text x="320" y="148">term 1</text><text x="320" y="168">exprs AND</text></g>
    <text class="edge-label" x="395" y="162">OR</text>
    <g class="node node--ok"><rect x="420" y="130" width="100" height="56" rx="6" /><text x="470" y="148">term 2</text><text x="470" y="168">exprs AND</text></g>
  </svg>
  <figcaption>Hard rules are ANDed; terms are ORed; expressions inside a term are ANDed</figcaption>
</figure>

The rules, in words:

- `nodeSelector` and node affinity together: the node must satisfy **both**.
- Several entries in `nodeSelectorTerms`: the node needs to satisfy **any one** of them (OR).
- Several expressions inside one term: the node needs to satisfy **all** of them (AND).
- Preferred rules: each one the node satisfies adds its `weight` (1 to 100) to the node's total score. The node with the highest total wins, together with all the other scoring rules.

> **Note:** to say "run on A or on B" put two terms. To say "on A and with label B" put two expressions in one term. Mixing them up is the most common affinity bug.

For keeping Pods away from nodes, `NotIn` and `DoesNotExist` work, but a **taint** on the node is usually the better tool, because the node owner decides and the Pods do not need to know. Taints have their own module.

## nodeName

`spec.nodeName` names one node directly. The scheduler skips the Pod, which makes it the bluntest tool:

- If the node does not exist, the Pod does not run (and may be deleted).
- If the node is full, the Pod fails with a reason such as `OutOfmemory` or `OutOfcpu`, because the resource check of the scheduler never ran.
- It overrides `nodeSelector` and affinity.

To pin a Pod to one node and still respect the scheduler, use a `nodeSelector` on `kubernetes.io/hostname` or node affinity.

## nominatedNodeName

The status of a pending Pod can carry `status.nominatedNodeName`. Two parties write it. An external component can suggest a node for the Pod, which the scheduler may ignore: it is a hint, not an order. The scheduler itself sets it after a preemption (see the Priority & eviction section), and when it has chosen a node but the Pod must wait in the Permit or PreBind steps (see the Framework module). This is beta since v1.35 and on by default (feature gate `NominatedNodeNameForExpectation`).

## Topology labels on the Pod

Beta since v1.35 and on by default (feature gate `PodTopologyLabelsAdmission`): when a Pod is bound, it receives the `topology.kubernetes.io/zone` and `topology.kubernetes.io/region` labels of its node, if the node has them. The application can read them with the downward API:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: zone-aware
spec:
  containers:
  - name: app
    image: busybox:1.37
    command: ["sh", "-c", "echo zone=$MY_ZONE; sleep 3600"]
    env:
    - name: MY_ZONE
      valueFrom:
        fieldRef:
          fieldPath: metadata.labels['topology.kubernetes.io/zone']
```

> **Key idea:** `nodeSelector` is an AND of exact labels; node affinity adds operators, OR between terms and soft `preferred` rules with weights, and every `IgnoredDuringExecution` rule is checked only at scheduling time; keep `nodeName` for tools that must bypass the scheduler.
