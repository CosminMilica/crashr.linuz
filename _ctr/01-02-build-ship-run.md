---
title: "Build, ship, run"
order: 2
level: container-basics
summary: "How an image travels from source code to a running container: build, test, registry, orchestrator, host, and the OCI standards that glue it together."
topics: ["image", "registry", "orchestrator", "OCI"]
takeaways:
  - "The path is build, test, registry, orchestrator, host; every stage is a trust point someone must secure."
  - "An image is layers, a config and a manifest named by SHA-256 hashes; the kernel is never inside."
  - "A tag like `1.4` is a movable label; the digest `sha256:...` identifies exactly one image."
  - "Writes go to a thin writable layer and vanish with the container: rebuild and replace, never patch in place."
  - "OCI has three specs (image, runtime, distribution), so images and registries work across tools."
---

## The pipeline

Every container deployment, from a laptop to a large cluster, follows the same path. Each stop is a system someone must secure.

<figure class="flow" style="--w: 734px">
  <svg viewBox="-2 -2 734 274" role="img" aria-label="Six stages. Top row, left to right: source and Dockerfile, build, test and scan, registry. The registry pushes down to the host on the second row by a pull. The orchestrator, also on the second row, assigns work to the host. The host runs a container on the third row.">
    <defs><marker id="bsr-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M130 30H198" marker-end="url(#bsr-head)" />
    <path class="edge" d="M330 30H398" marker-end="url(#bsr-head)" />
    <path class="edge" d="M530 30H598" marker-end="url(#bsr-head)" />
    <path class="edge" d="M665 50V108" marker-end="url(#bsr-head)" />
    <path class="edge" d="M530 140H598" marker-end="url(#bsr-head)" />
    <path class="edge" d="M665 160V218" marker-end="url(#bsr-head)" />
    <text class="edge-label" x="164" y="22">commit</text>
    <text class="edge-label" x="364" y="22">image</text>
    <text class="edge-label" x="564" y="22">push</text>
    <text class="edge-label" x="700" y="84">pull</text>
    <text class="edge-label" x="564" y="132">assign</text>
    <text class="edge-label" x="700" y="194">run</text>
    <g class="node node--muted"><rect x="1" y="10" width="128" height="40" rx="8" /><text x="65" y="30">Dockerfile</text></g>
    <g class="node node--proc"><rect x="200" y="10" width="128" height="40" rx="8" /><text x="264" y="30">build (CI)</text></g>
    <g class="node node--proc"><rect x="400" y="10" width="128" height="40" rx="8" /><text x="464" y="30">test, scan</text></g>
    <g class="node node--call"><rect x="600" y="10" width="128" height="40" rx="8" /><text x="664" y="30">registry</text></g>
    <g class="node node--call"><rect x="370" y="120" width="158" height="40" rx="8" /><text x="449" y="140">orchestrator</text></g>
    <g class="node node--proc"><rect x="600" y="120" width="128" height="40" rx="8" /><text x="664" y="140">host</text></g>
    <g class="node node--ok"><rect x="600" y="220" width="128" height="40" rx="8" /><text x="664" y="240">container</text></g>
  </svg>
  <figcaption>The image is built once, then the identical artifact is stored, shipped and run</figcaption>
</figure>

| Stage | What happens | Who touches it |
|---|---|---|
| **Build** | a `Dockerfile` (or `Containerfile`) says which base image to start from, which packages and code to add, which command to run. The builder turns it into an **image**. | developers, CI |
| **Test and accredit** | the same image goes through functional tests, vulnerability scans and policy checks; approved images may be signed | CI, security |
| **Registry** | a server that stores images, names them (`repo:tag`) and hands them out over HTTPS | everyone who pushes or pulls |
| **Orchestrator** | software that decides which host runs how many copies of which image, restarts failures, wires up networks. Kubernetes is the standard one | platform team |
| **Host** | a Linux machine (usually a VM) with a container runtime that pulls the image and starts the container | platform team, cloud provider |

A small setup can skip the orchestrator: you run `docker run` on one host. The risks are the same, only fewer.

The benefit is that the thing tested is the thing that runs. Nothing is installed on the production host by hand. That is also what makes security checks **portable**: scan the image once, trust the result everywhere it runs.

## What an image is

An **image** is a bundle of files plus a small description of how to run them. Technically it has three parts, all stored as blobs named by their SHA-256 hash:

| Part | Holds |
|---|---|
| **layers** | tar archives of file changes, stacked in order. The base layer is a minimal userland (Alpine, Debian, a distroless base). The kernel is never in an image |
| **config** | default command, user, environment, exposed ports, labels, the layer list |
| **manifest** | the list that ties config and layers together by hash. An **index** (multi-arch manifest) lists one manifest per CPU architecture |

You can see it for yourself. Recent Docker saves images in the standard layout:

```
$ docker save alpine:3.22 | tar -t | grep -v '^blobs/sha256/'
blobs/
blobs/sha256/
index.json
manifest.json
oci-layout
```

Because content is addressed by hash, two images that share a base layer store it once, and the **digest** (`sha256:...`) of a manifest identifies exactly one image. A tag such as `1.4` is only a movable label. The Images & registries section builds on this.

When a container starts, the runtime stacks the layers read-only (with an overlay filesystem) and adds one thin **writable layer** on top. Writes go there and disappear with the container. That is the technical basis for **immutability**: you do not patch a running container, you build a new image and replace the container. The [Containers & images]({{ site.baseurl }}{% link _modules/17-02-containers.md %}) module shows the overlay mechanics.

## The OCI standards

Early on, Docker's formats were the only ones. Today three specifications of the **Open Container Initiative** (OCI, under the Linux Foundation) keep tools interchangeable:

| Spec | Defines | Practical effect |
|---|---|---|
| **Image spec** | layers, config, manifest, index | an image built by Docker, Podman, BuildKit or Buildah runs anywhere |
| **Runtime spec** | a *bundle* (a root filesystem plus `config.json`) and the lifecycle of a container made from it | `runc`, `crun`, gVisor's `runsc` and Kata all take the same input |
| **Distribution spec** | the HTTP API of a registry (push, pull, list tags) | any client talks to any registry (Docker Hub, GHCR, ECR, Harbor, Quay) |

So "start a container" really means: pull the image by the distribution API, unpack it by the image spec, write an OCI bundle, and hand it to a low-level runtime that creates the namespaces and cgroups and executes your process. The runtime stack (Docker Engine, containerd, CRI-O, runc) is the topic of the Runtimes & sandboxes section.

> **Note:** since version 1.24 Kubernetes no longer includes Docker support ("dockershim"). Clusters talk to containerd or CRI-O directly. Images built with Docker still run unchanged, because they follow the OCI image spec.

## Where security fits

Each stage of the pipeline has its own threats, and so does each hand-over:

- At **build**: vulnerable base images, secrets baked into layers, malicious dependencies.
- In the **registry**: stale images, weak access control, tampering in transit.
- At the **orchestrator**: who may deploy what, where.
- On the **host**: how much of the host a container can touch.

The next two modules list the threats and put them on one map.

> **Key idea:** build once, test that exact image, store it in a registry, let an orchestrator run it on hosts. Every stage is a trust point, and the image (named by its digest) is the unit that moves through all of them.
