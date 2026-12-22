---
title: "Images"
order: 1
level: containers
summary: "What a container image is, how an image name breaks into registry, repository, tag and digest, and why a digest is the only name that cannot move."
topics: ["image", "tag", "digest", "registry"]
takeaways:
  - "An image is immutable: to change code you build a new image and replace the container, never patch a running one."
  - "A reference is registry, repository, tag and digest; no tag means `latest`, no registry means the runtime default."
  - "Only the digest is immutable; the owner can move a tag, so two nodes can run different code from one Deployment."
  - "Never run `latest` in production; use a fixed tag for readability and a digest when you need a guarantee."
  - "An image index serves one name for several CPU architectures, and a pull fails if no entry matches the node."
---

## From image to container

A **container image** is a sealed package: your program, the runtime it needs, the system libraries and some default settings. A **container** is that package started on a node. Every node in the cluster runs the containers of the Pods assigned to it, and all containers of one Pod run on the same node.

Two rules follow from this and shape everything in Kubernetes:

- An image is **immutable**. You never patch a running container. To change the code you build a new image and replace the container with one started from it.
- The same image behaves the same on every node, because the dependencies travel with it.

The word "container" is used loosely, so check what your colleagues mean. In this course it means one process (with its files and limits) started from one image. How the kernel isolates it is explained in the [containers course]({{ site.baseurl }}{% link _ctr/01-01-what-is-a-container.md %}).

## Reading an image name

The `image` field of a container holds a **reference** with up to four parts.

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>registry.example:5000</code><small>registry host</small></span>
    <span class="part part--2"><code>/shop/api</code><small>repository</small></span>
    <span class="part part--3"><code>:1.4.2</code><small>tag</small></span>
    <span class="part part--4"><code>@sha256:9f3a...</code><small>digest</small></span>
  </div>
  <figcaption>The registry host (with an optional port) and the repository say where the image lives; the tag and the digest say which version</figcaption>
</figure>

| Part | If you leave it out | Can it change? |
|---|---|---|
| Registry host | the container runtime's default registry, which is Docker Hub unless you configured another | n/a |
| Repository | not optional | n/a |
| Tag | `latest` | yes: the registry owner can move a tag to a different image at any time |
| Digest | none: the tag is used | never: it is a hash of the image content |

Some references and what they mean:

| Reference | Meaning |
|---|---|
| `busybox` | `docker.io/library/busybox:latest` |
| `busybox:1.37` | `docker.io/library/busybox:1.37` |
| `registry.k8s.io/pause:3.10` | a custom registry and a fixed tag |
| `registry.k8s.io/pause@sha256:...` | that exact image content, found by its digest |
| `registry.k8s.io/pause:3.10@sha256:...` | tag for the human reader; **only the digest is used** to pull |

A tag may use letters, digits, underscores, periods and dashes, must not start with a period or dash, and is at most 128 characters long. A digest is an algorithm name and a hash, such as `sha256:` followed by 64 hex digits.

## Tag or digest

A tag is a label that someone can re-attach. If the owner of `shop/api:1.4` pushes a rebuilt image under the same tag, two nodes can run different code from the same Deployment: the one that pulled yesterday and the one that pulled today.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 220" role="img" aria-label="References into a registry. The digest sha256:9f3a points to image A and always will. The tag api:1.4 pointed to image A on Monday, but after a rebuild on Friday the same tag points to image B, so nodes that pulled at different times run different code.">
    <defs><marker id="img-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <g class="node node--ok"><rect x="1" y="10" width="200" height="44" rx="8" /><text x="101" y="32">@sha256:9f3a</text></g>
    <g class="node node--call"><rect x="1" y="76" width="200" height="44" rx="8" /><text x="101" y="98">api:1.4 on Mon</text></g>
    <g class="node node--call"><rect x="1" y="160" width="200" height="44" rx="8" /><text x="101" y="182">api:1.4 on Fri</text></g>
    <g class="node node--muted"><rect x="440" y="10" width="250" height="110" rx="8" /><text x="565" y="65">image A</text></g>
    <g class="node node--proc"><rect x="440" y="160" width="250" height="44" rx="8" /><text x="565" y="182">image B (rebuilt)</text></g>
    <path class="edge" d="M201 32H440" marker-end="url(#img-head)" />
    <path class="edge" d="M201 98H440" marker-end="url(#img-head)" />
    <path class="edge" d="M201 182H440" marker-end="url(#img-head)" />
    <text class="edge-label" x="320" y="24">never moves</text>
    <text class="edge-label" x="320" y="90">same tag</text>
    <text class="edge-label" x="320" y="174">same tag, new image</text>
  </svg>
  <figcaption>A tag can be moved to a new image; a digest names one image forever</figcaption>
</figure>

Practical rules:

- Never run `latest` in production. You cannot tell which version is running, and you cannot roll back to "the previous latest".
- Use a specific tag for readability and a digest when you need a guarantee. Pipelines often write the digest into the manifest after the build.
- Some admission controllers rewrite tags to digests when a Pod is created, so the whole workload runs one build whatever happens at the registry. Verifying where an image came from is covered in [Provenance]({{ site.baseurl }}{% link _ctr/03-05-provenance.md %}).

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: shop-api
spec:
  containers:
    - name: api
      image: registry.k8s.io/pause:3.10
```

## Images for several CPU architectures

A registry can serve an **image index**: one name that lists several images, one per CPU architecture (for example `amd64` and `arm64`). Each node's runtime asks for the entry that matches its own architecture, so one reference works on a mixed cluster. Release images of the Kubernetes project follow this scheme: `pause` is the index, while a name with a suffix such as `pause-amd64` is a single-architecture image kept for old manifests that hardcode it.

If a node cannot find a matching entry, the pull fails. Build and push multi-architecture images when your nodes are mixed.

## Image names in the cluster you operate

Two small facts that save debugging time:

- The default registry is a setting of the container runtime on each node, not of Kubernetes. A short name such as `busybox` can resolve differently on two clusters.
- Pulling is done by the kubelet through the runtime, on the node where the Pod is scheduled. The API server never touches images. Pull timing is the next module.

> **Key idea:** An image reference is registry, repository, tag and digest; only the digest is immutable. Use a fixed tag at least and a digest where you need the same bytes everywhere.
