---
title: "Taints"
order: 4
level: scheduling
summary: "Nodes that repel Pods: taints, tolerations, the three effects, how several taints combine, tolerationSeconds, dedicated nodes, and the taints the cluster adds when a node is unhealthy."
topics: ["taint", "toleration", "NoExecute", "tolerationSeconds"]
takeaways:
  - "A taint is `key=value:effect` on a node; a toleration on the Pod only allows it, and a trailing `-` in `kubectl taint` removes it."
  - "`NoSchedule` blocks new Pods, `PreferNoSchedule` only lowers the score, and `NoExecute` also evicts Pods already running."
  - "The scheduler drops the taints a Pod tolerates and judges the rest, so one untolerated `NoSchedule` taint filters the node out."
  - "Dedicating nodes needs both halves: a taint with a toleration keeps others out, a label with a selector keeps yours in."
  - "Every Pod gets `not-ready` and `unreachable` tolerations of 300 seconds, so a failing node keeps its Pods for five minutes."
---

## Repelling instead of attracting

Affinity is a property of a Pod: it is attracted to some nodes. A **taint** is the opposite: a property of a node that pushes Pods away. A **toleration** is a property of a Pod that says "that taint does not bother me".

A taint has a key, an optional value and an **effect**, written `key=value:effect`.

```
$ kubectl taint nodes gpu-1 dedicated=ml:NoSchedule
$ kubectl taint nodes gpu-1 dedicated=ml:NoSchedule-
```

The first command adds the taint; the same text with a trailing `-` removes it. `kubectl taint nodes gpu-1 dedicated-` removes every taint with that key. The value may be left out (`gpu:NoSchedule`). `kubectl describe node gpu-1` lists the taints.

A Pod that tolerates it:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: trainer
spec:
  tolerations:
  - key: dedicated
    operator: Equal
    value: ml
    effect: NoSchedule
  containers:
  - name: trainer
    image: busybox:1.37
    command: ["sleep", "3600"]
```

A toleration **matches** a taint when the keys and the effects are equal and one of these holds:

- `operator: Exists` (and no `value`): any value of the taint is fine;
- `operator: Equal` (the default) and the values are equal.

Two special cases: an empty `key` with `operator: Exists` matches every taint (the effect must still agree if you give one), and an empty `effect` matches every effect of that key.

## The three effects

| Effect | New Pods that do not tolerate it | Pods already running there |
|---|---|---|
| `NoSchedule` | not placed (filter) | stay |
| `PreferNoSchedule` | placed only if nothing better exists (score) | stay |
| `NoExecute` | not placed | evicted |

For `NoExecute`, a running Pod without a toleration is evicted at once. A Pod that tolerates it with no `tolerationSeconds` stays forever. A Pod that tolerates it with `tolerationSeconds: N` stays N seconds after the taint appears, and is evicted after that, unless the taint is gone first.

## Several taints: a filter

A node can have many taints and a Pod many tolerations. The scheduler takes the taints of the node, throws away the ones the Pod tolerates, and looks at what is left.

<figure class="flow" style="--w: 720px">
  <svg viewBox="0 0 720 260" role="img" aria-label="A decision flow for every taint on a node. The first box, each taint on the node, leads to the question: does the Pod have a matching toleration? If yes, the taint is ignored. If no, the effect decides: NoSchedule takes the node out, PreferNoSchedule lowers its score, NoExecute takes the node out and evicts the Pods that are running there.">
    <defs><marker id="tn-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="10" y="95" width="120" height="50" rx="6" /><text x="70" y="113">each taint</text><text x="70" y="131">on the node</text></g>
    <g class="node node--call"><rect x="165" y="95" width="130" height="50" rx="6" /><text x="230" y="113">Pod has a</text><text x="230" y="131">toleration?</text></g>
    <g class="node node--ok"><rect x="340" y="15" width="120" height="44" rx="6" /><text x="400" y="37">ignored</text></g>
    <g class="node node--muted"><rect x="398" y="80" width="312" height="44" rx="6" /><text x="554" y="102">NoSchedule: node is out</text></g>
    <g class="node node--muted"><rect x="398" y="140" width="312" height="44" rx="6" /><text x="554" y="162">PreferNoSchedule: lower score</text></g>
    <g class="node node--muted"><rect x="398" y="200" width="312" height="44" rx="6" /><text x="554" y="222">NoExecute: out, Pods evicted</text></g>
    <path class="edge" d="M130 120H163" marker-end="url(#tn-head)" />
    <path class="edge" d="M230 95V37H338" marker-end="url(#tn-head)" />
    <text class="edge-label" x="252" y="70">yes</text>
    <path class="edge" d="M295 120H345V102H396" marker-end="url(#tn-head)" />
    <path class="edge" d="M345 120V162H396" marker-end="url(#tn-head)" />
    <path class="edge" d="M345 162V222H396" marker-end="url(#tn-head)" />
    <text class="edge-label" x="322" y="112">no</text>
  </svg>
  <figcaption>The taints left after the tolerations are removed decide what happens</figcaption>
</figure>

If at least one left-over taint has `NoSchedule`, the node is filtered out. Otherwise, if at least one has `PreferNoSchedule`, the node is only ranked lower. If at least one has `NoExecute`, the Pod is evicted if it runs there and is not placed there if it does not.

Example: the node `gpu-1` has the three taints `gpu=true:NoSchedule`, `gpu=true:NoExecute` and `team=ml:NoSchedule`. A Pod tolerates only the first two. The third is not ignored, so the Pod cannot be scheduled on `gpu-1`. If the Pod already ran there when the third taint was added, it keeps running, because that taint is `NoSchedule`, and no `NoExecute` taint is left over.

> **Note:** `nodeName` skips the scheduler, so it also skips taints with the effect `NoSchedule`. But the kubelet still enforces `NoExecute` and will remove such a Pod.

## Dedicated nodes: taint and label

A toleration only **allows** a Pod onto a tainted node. It does not attract it: the Pod may still land anywhere else. To dedicate nodes to a team you need both halves.

| Half | On the node | On the Pod |
|---|---|---|
| keep others out | taint `dedicated=ml:NoSchedule` | toleration for it |
| keep these Pods in | label `dedicated=ml` | `nodeSelector` or required node affinity on that label |

Writing the toleration and the selector into every manifest is error-prone, so this is usually done by an admission controller (or a policy engine) that adds both for a namespace. For special hardware the docs suggest naming the hardware as an extended resource (GPUs, for example), tainting the nodes with the extended resource's name and enabling the `ExtendedResourceToleration` admission controller: a Pod that requests the resource then gets the toleration automatically, and Pods that do not request it stay out. Taints as a security boundary, and their traps, are in the Container & Kubernetes Security course: [Node separation]({{ site.baseurl }}{% link _ctr/14-07-node-separation.md %}).

## Taints that the cluster adds

The node lifecycle machinery puts taints on a node by itself. The scheduler looks at taints, not at node conditions, so conditions never affect scheduling directly.

| Taint (key under `node.kubernetes.io/`) | Added when | Effect |
|---|---|---|
| `not-ready` | the Ready condition is `False` | `NoExecute` |
| `unreachable` | the Ready condition is `Unknown`: the control plane lost contact | `NoExecute` |
| `memory-pressure` | the node has memory pressure | `NoSchedule` |
| `disk-pressure` | the node has disk pressure | `NoSchedule` |
| `pid-pressure` | the node has PID pressure | `NoSchedule` |
| `network-unavailable` | the node network is not ready | `NoSchedule` |
| `unschedulable` | the node is cordoned | `NoSchedule` |

One more, `node.cloudprovider.kubernetes.io/uninitialized`, is put on a node when the kubelet runs with an external cloud provider, and stays until a cloud controller has initialized the node. The conditions behind the pressure taints are explained in the Priority & eviction section.

Because of these taints you do not need to do anything for unhealthy nodes: new Pods keep away from them, and a node that is `not-ready` or `unreachable` loses its Pods.

### Not so fast: 300 seconds

If every Pod were evicted at the first failed heartbeat, a network blip would restart half the cluster. So Kubernetes adds two tolerations to every Pod that does not set them itself: `not-ready` and `unreachable`, both `NoExecute` with `tolerationSeconds: 300`. A Pod stays bound to a failing node for five minutes. You can change that per Pod:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: session-cache
spec:
  tolerations:
  - key: node.kubernetes.io/unreachable
    operator: Exists
    effect: NoExecute
    tolerationSeconds: 900
  containers:
  - name: cache
    image: busybox:1.37
    command: ["sleep", "3600"]
```

A workload with a lot of local state may want a longer wait, hoping the partition heals. A stateless one can use a short value to fail over sooner.

Other details:

- A DaemonSet Pod gets `NoExecute` tolerations for `not-ready` and `unreachable` with no time limit, and `NoSchedule` tolerations for the pressure, `unschedulable` and (for host-network Pods) `network-unavailable` taints. See the StatefulSets & DaemonSets section.
- The control plane limits how fast it adds these taints, so that a network failure that hides many nodes does not trigger all the evictions at once.
- A Pod whose QoS class is not `BestEffort` automatically gets a toleration for `memory-pressure`, so only `BestEffort` Pods are kept away from a node under memory pressure.
- Since v1.29 the eviction is done by a separate controller, the taint-eviction-controller, which can be switched off in kube-controller-manager with `--controllers=-taint-eviction-controller`.
- If the node is unreachable, the decision to delete a Pod cannot reach its kubelet. Until contact returns, the Pod may keep running on the partitioned node.

## Numeric taints

Alpha since v1.35 (still alpha in v1.38), behind the feature gate `TaintTolerationComparisonOperators`, off by default: a toleration may use `operator: Gt` or `Lt` to compare a numeric taint value, for example an SLA level.

```yaml
tolerations:
- key: sla.example.com/level
  operator: Gt
  value: "900"
  effect: NoSchedule
```

It matches a node tainted `sla.example.com/level=950:NoSchedule`. Both values must be integers; a value that does not parse never matches. Taint values on nodes are not validated, only the Pod's toleration is.

Taints can also be put on single devices when the cluster uses dynamic resource allocation, so a faulty GPU can be avoided without a taint on the whole node. That belongs to the Dynamic resource allocation section.

> **Key idea:** a taint repels every Pod that lacks a matching toleration, according to its effect (`NoSchedule` keeps new Pods out, `PreferNoSchedule` only lowers the score, `NoExecute` also evicts); a toleration only allows, so dedicated nodes need a taint plus a label, and node trouble reaches Pods through built-in `NoExecute` taints with a 300-second grace.
