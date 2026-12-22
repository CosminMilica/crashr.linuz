---
title: "Out of service"
order: 9
level: node-resources
summary: "What happens when a node dies without the kubelet noticing: stuck StatefulSet Pods and volumes, the out-of-service taint, and the 6-minute forced storage detach."
topics: ["out-of-service taint", "non-graceful shutdown", "VolumeAttachment", "force detach"]
takeaways:
  - "After a non-graceful shutdown, StatefulSet Pods stay `Terminating` and their volumes stay attached to the dead node."
  - "Taint the node `node.kubernetes.io/out-of-service` (`NoExecute` or `NoSchedule`) to force-delete its Pods and detach volumes."
  - "First verify the node is really off, not rebooting; a live node keeps writing while another mounts the volume."
  - "Nothing removes the taint for you; take it off with `kubectl taint ... out-of-service:NoExecute-` once Pods run elsewhere."
  - "A second path force-detaches volumes after 6 minutes of failed deletion on an unhealthy node, and risks corruption too."
---

## When nobody says goodbye

Graceful shutdown (previous lesson) works only if the kubelet is told. A power cut, a hypervisor crash, a `poweroff` that does not use the systemd inhibitor path, or periods that are set wrong all give a **non-graceful** shutdown: the node is down and the kubelet never had a chance to stop anything.

For stateless Deployments that is mostly fine. The Pods are replaced on other nodes. For a StatefulSet it is not:

- The Pod objects stay in `Terminating` forever, because only the dead kubelet could confirm their deletion.
- The StatefulSet controller will not start a Pod with the same name while the old one still exists, since the name has to stay unique.
- The volumes of those Pods stay attached to the dead node (their `VolumeAttachment` objects are not removed), so no other node can mount them.

The application is down until the node comes back. If the node never returns, it stays down.

<figure class="flow" style="--w: 700px">
  <svg viewBox="0 0 700 250" role="img" aria-label="Recovery from a non-graceful node shutdown in five steps. The node dies and its StatefulSet Pods stay in Terminating. The operator checks that the node is really off. The operator adds the out-of-service taint. The control plane force-deletes the Pods and detaches their volumes at once. The Pods start on another node and the operator removes the taint after the node is back.">
    <defs><marker id="oos-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0 0 L10 5 L0 10 z"/></marker></defs>
    <g class="node node--muted"><rect x="10" y="20" width="200" height="44" rx="6"/><text x="110" y="42">node dies</text></g>
    <g class="node node--call"><rect x="250" y="20" width="200" height="44" rx="6"/><text x="350" y="42">verify it is off</text></g>
    <g class="node node--call"><rect x="490" y="20" width="200" height="44" rx="6"/><text x="590" y="42">add the taint</text></g>
    <g class="node node--proc"><rect x="490" y="120" width="200" height="44" rx="6"/><text x="590" y="142">force delete Pods</text></g>
    <g class="node node--proc"><rect x="250" y="120" width="200" height="44" rx="6"/><text x="350" y="142">detach volumes</text></g>
    <g class="node node--ok"><rect x="10" y="120" width="200" height="44" rx="6"/><text x="110" y="142">Pods run again</text></g>
    <g class="node node--call"><rect x="10" y="200" width="680" height="40" rx="6"/><text x="350" y="220">when the node is back and checked: remove the taint</text></g>
    <path class="edge" d="M210 42 L250 42" marker-end="url(#oos-arrow)"/>
    <path class="edge" d="M450 42 L490 42" marker-end="url(#oos-arrow)"/>
    <path class="edge" d="M590 64 L590 120" marker-end="url(#oos-arrow)"/>
    <path class="edge" d="M490 142 L450 142" marker-end="url(#oos-arrow)"/>
    <path class="edge" d="M250 142 L210 142" marker-end="url(#oos-arrow)"/>
    <path class="edge" d="M110 164 L110 200" marker-end="url(#oos-arrow)"/>
  </svg>
  <figcaption>You are the one who declares the node dead, and you must undo that declaration afterwards</figcaption>
</figure>

## The out-of-service taint

A person can tell the cluster that a node is gone, by putting the taint `node.kubernetes.io/out-of-service` on it. The effect can be `NoExecute` or `NoSchedule`. This feature is **stable** (since v1.28). With the taint set:

1. Pods on that node that have no matching toleration are **force-deleted**.
2. Volume detach operations for those Pods run **immediately**.

The Pods can then start on another node, and the volumes attach there.

```
kubectl taint nodes worker-3 node.kubernetes.io/out-of-service=nodeshutdown:NoExecute
kubectl taint nodes worker-3 node.kubernetes.io/out-of-service:NoExecute-
```

The first line adds the taint, the second (with the trailing `-`) removes it.

> **Note:** Before you add the taint, make sure the node is really shut down or powered off, and **not in the middle of a reboot**. A node that is still alive keeps writing to its volumes while another node mounts them. Afterwards, remove the taint yourself: once the Pods run elsewhere and you have confirmed that the old node is back in good shape. Nothing removes it automatically.

## Force detach after 6 minutes

There is a second, automatic path. If a Pod's deletion has not succeeded for **6 minutes** and the node is unhealthy at that moment, Kubernetes force-detaches the Pod's volumes.

| | Out-of-service taint | Forced detach on timeout |
|---|---|---|
| Triggered by | an operator who checked the node | a timer: 6 minutes of failed deletion |
| Safe if | the node is really off | only if the node is also really off; the timer cannot know |
| Risk | a mistake means two writers | a workload still running on the node breaks the CSI rule that unpublish comes after unstage and unpublish; the volume may be corrupted |
| Switch | add or remove the taint | on by default; `disable-force-detach-on-timeout` in the kube-controller-manager turns it off |

With forced detach disabled, a volume on a node that has been unhealthy for more than 6 minutes keeps its `VolumeAttachment`, and the unhealthy Pods must be recovered with the taint procedure above.

> **Note:** Both paths risk data corruption when used carelessly. Follow the steps exactly: verify the node is off, taint, wait for the move, remove the taint.

> **Key idea:** When a node dies without the kubelet noticing, StatefulSet Pods and their volumes are stuck until you check that the node is really off and add the `node.kubernetes.io/out-of-service` taint, which force-deletes the Pods and detaches the volumes at once; remove the taint afterwards.
