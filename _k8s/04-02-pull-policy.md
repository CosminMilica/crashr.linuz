---
title: "Pull policy"
order: 2
level: containers
summary: "When the kubelet downloads an image: imagePullPolicy and its defaults, forcing a pull, ImagePullBackOff, pre-pulled images and how many pulls run at once."
topics: ["imagePullPolicy", "ImagePullBackOff", "serializeImagePulls", "pre-pulled images"]
takeaways:
  - "`imagePullPolicy` picks when the kubelet asks the runtime to pull: `IfNotPresent`, `Always` or `Never`."
  - "The default is set once at creation: `latest` or no tag gives `Always`, any other tag or a digest gives `IfNotPresent`."
  - "A moved tag with `IfNotPresent` leaves old nodes on the old build, so use unique tags or digests, or set `Always`."
  - "A failed pull shows `ErrImagePull` then `ImagePullBackOff`, backing off up to 5 minutes; `kubectl describe pod` says why."
  - "The kubelet pulls one image at a time by default; `serializeImagePulls: false` and `maxParallelImagePulls` allow more."
---

## Who pulls, and when

The **kubelet** on each node starts the containers of its Pods. Before it can, the image must be on the node. The kubelet does not download anything itself: it asks the container runtime, and the runtime talks to the registry. Each node decides on its own, so two nodes may pull the same image at the same moment.

The container field `imagePullPolicy` says when the runtime is asked to pull.

| Value | The kubelet... | Use it when |
|---|---|---|
| `IfNotPresent` | pulls only if the image is not already on the node | fixed tags and digests: the normal choice |
| `Always` | asks the runtime to pull on every container start | moving tags such as `latest`, or when each start must check the registry |
| `Never` | never pulls; starts the container only if the image is already on the node | images you preloaded on purpose |

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 196" role="img" aria-label="What each pull policy does when a container starts. Always: ask the registry and fetch only the layers the node lacks, then start. IfNotPresent: if the image is on the node, start; if not, pull it first. Never: if the image is on the node, start; if not, the container fails with an error.">
    <defs><marker id="pull-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--proc"><rect x="1" y="14" width="150" height="44" rx="8" /><text x="76" y="36">Always</text></g>
    <g class="node node--call"><rect x="231" y="6" width="230" height="60" rx="8" /><text x="346" y="26">ask the registry,</text><text x="346" y="48">fetch missing layers</text></g>
    <g class="node node--ok"><rect x="541" y="14" width="198" height="44" rx="8" /><text x="640" y="36">start</text></g>
    <g class="node node--proc"><rect x="1" y="78" width="150" height="44" rx="8" /><text x="76" y="100">IfNotPresent</text></g>
    <g class="node node--call"><rect x="231" y="78" width="230" height="44" rx="8" /><text x="346" y="100">image on node?</text></g>
    <g class="node node--ok"><rect x="541" y="70" width="198" height="60" rx="8" /><text x="640" y="90">yes: start</text><text x="640" y="112">no: pull first</text></g>
    <g class="node node--proc"><rect x="1" y="142" width="150" height="44" rx="8" /><text x="76" y="164">Never</text></g>
    <g class="node node--call"><rect x="231" y="142" width="230" height="44" rx="8" /><text x="346" y="164">image on node?</text></g>
    <g class="node node--muted"><rect x="541" y="134" width="198" height="60" rx="8" /><text x="640" y="154">yes: start</text><text x="640" y="176">no: error</text></g>
    <path class="edge" d="M151 36H231" marker-end="url(#pull-head)" />
    <path class="edge" d="M461 36H541" marker-end="url(#pull-head)" />
    <path class="edge" d="M151 100H231" marker-end="url(#pull-head)" />
    <path class="edge" d="M461 100H541" marker-end="url(#pull-head)" />
    <path class="edge" d="M151 164H231" marker-end="url(#pull-head)" />
    <path class="edge" d="M461 164H541" marker-end="url(#pull-head)" />
  </svg>
  <figcaption>The three policies differ only in what the kubelet does when the image is, or is not, already on the node</figcaption>
</figure>

`Always` is cheaper than it sounds. The runtime resolves the tag to a digest at the registry and downloads only the layers the node does not hold. If every layer is cached, nothing is downloaded. The kubelet itself never checks the local cache.

## The default depends on the tag

If you leave out `imagePullPolicy`, the API server fills it in when the object is created:

| Image reference | Default policy |
|---|---|
| has a digest | `IfNotPresent` |
| tag is `latest` | `Always` |
| no tag at all | `Always` |
| any other tag | `IfNotPresent` |

> **Note:** The default is computed **once, at creation**. If you create a Deployment with `shop/api:1.4` and later change the image to `shop/api:latest`, the field stays `IfNotPresent`. The policy of a container cannot be updated in place on a Pod, so when you change the image style, set the policy explicitly in the manifest.

This is the reason a **moved tag** is dangerous with `IfNotPresent`. A node that already holds `shop/api:1.4` keeps running the old build and never looks at the registry, while a new node pulls the new one. Two cures: use unique tags or digests, or set `Always`.

To force a pull you can set `Always`, use `latest` or no tag and let the default apply, or enable the `AlwaysPullImages` admission controller on the cluster (an administrator's choice; its security use is covered in [Registries]({{ site.baseurl }}{% link _ctr/03-04-registries.md %})).

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: shop-api
spec:
  replicas: 2
  selector:
    matchLabels:
      app: shop-api
  template:
    metadata:
      labels:
        app: shop-api
    spec:
      containers:
        - name: api
          image: registry.example:5000/shop/api:1.4.2
          imagePullPolicy: IfNotPresent
```

## When the pull fails

If the image cannot be fetched, the container stays in the **Waiting** state and shows `ErrImagePull`, then `ImagePullBackOff`. The kubelet keeps retrying with a growing delay, up to a ceiling of 5 minutes between attempts. A Pod does not recover by itself while the cause remains.

| Typical cause | What to look for |
|---|---|
| Typo in the name or tag | the event text names the reference that failed |
| Private registry without credentials | an "unauthorized" or "access denied" message (see the next module) |
| Registry or network unreachable from the node | timeouts or DNS errors in the event |
| `Never` and the image is not on the node | an error that the image is not present |

`kubectl describe pod NAME` lists the pull events at the bottom: the reason and the message come from the runtime.

## Pre-pulled images

With `IfNotPresent` or `Never` the kubelet uses a local copy. So you can preload images on every node, either to start faster or to run images from a private registry without credentials. Two cautions:

- Every node needs the same images, including nodes added later. It works poorly where a cloud service replaces nodes for you.
- On a cluster where the feature gate `KubeletEnsureSecretPulledImages` is enabled (beta since v1.35, on by default), a Pod must prove it has the right to use a private image even if the image is already cached. That closes the hole where a Pod without credentials uses a neighbour's cached image. The next module explains it.

## Serial and parallel pulls

By default the kubelet sends **one pull request at a time** to the runtime; others wait in line. That protects the node's network and disk, but a node that starts many Pods waits for each image in turn.

Two kubelet configuration fields change this (they are node settings, not Pod fields):

| Field | Effect |
|---|---|
| `serializeImagePulls: false` | send pull requests immediately, so several images download in parallel |
| `maxParallelImagePulls: N` | cap the number of simultaneous pulls (stable); a value of 2 or more needs `serializeImagePulls: false`, or the kubelet will not start |

The kubelet never pulls two images in parallel for **one** Pod: an init container's image and the app container's image come one after the other. Parallelism only helps when different Pods need different images.

> **Key idea:** `imagePullPolicy` decides whether the kubelet asks the runtime for an image at each start; the default comes from the tag and is fixed at creation. A moved tag plus `IfNotPresent` gives different code on different nodes, so pin versions.
