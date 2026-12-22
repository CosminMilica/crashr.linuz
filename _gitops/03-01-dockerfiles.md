---
title: "Dockerfiles"
order: 1
level: containers
summary: "Write a Dockerfile, build and tag an image, push it to a registry, and keep the layer cache working for you."
topics: ["Dockerfile", "docker build", "layers", "registry"]
takeaways:
  - "Each filesystem-changing Dockerfile instruction adds a layer; `EXPOSE` only documents a port."
  - "Docker rebuilds from the first changed instruction down, so copy the dependency file before the source."
  - "Run as a non-root `USER` and never ship a development server."
  - "Avoid `latest` in manifests; a digest `@sha256:...` records exactly what runs."
---

## Why GitOps starts with images

Kubernetes runs images, it does not build them. Every GitOps flow in this course ends the same way: a manifest in Git names an image, and the cluster pulls it. So the first skill is to produce a good image and push it somewhere the cluster can reach.

<figure class="flow" style="--w: 736px">
  <svg viewBox="-2 -2 736 48" role="img" aria-label="A Dockerfile goes into docker build, which produces an image in the local cache, which docker push sends to a registry.">
    <defs><marker id="g0301-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M138 22H198" marker-end="url(#g0301-arrow)" />
    <path class="edge" d="M336 22H396" marker-end="url(#g0301-arrow)" />
    <path class="edge" d="M534 22H594" marker-end="url(#g0301-arrow)" />
    <g class="node node--proc"><rect x="0" y="0" width="138" height="44" rx="8" /><text x="69" y="22">Dockerfile</text></g>
    <g class="node node--proc"><rect x="198" y="0" width="138" height="44" rx="8" /><text x="267" y="22">docker build</text></g>
    <g class="node node--proc"><rect x="396" y="0" width="138" height="44" rx="8" /><text x="465" y="22">local image</text></g>
    <g class="node node--ok"><rect x="594" y="0" width="138" height="44" rx="8" /><text x="663" y="22">registry</text></g>
  </svg>
  <figcaption>From recipe to registry: the registry copy is what the cluster pulls</figcaption>
</figure>

## A Dockerfile in one table

A Dockerfile is a list of instructions. Each one that changes the filesystem adds a **layer**.

| Instruction | What it does |
|---|---|
| `FROM` | start from a base image (the bottom layer) |
| `WORKDIR` | set the working directory, create it if needed |
| `COPY` | copy files from your build context into the image |
| `RUN` | run a command at build time (install packages) |
| `ENV` | set an environment variable, also at runtime |
| `EXPOSE` | document the port; it does not publish anything |
| `USER` | the user the process runs as |
| `ENTRYPOINT` / `CMD` | the fixed program / its default arguments |

## A small example

This one is neutral and tiny: a static page served by busybox. It builds in seconds and runs as a non-root user.

```dockerfile
FROM busybox:1.37
RUN adduser -D -u 10001 app
WORKDIR /www
COPY index.html .
USER 10001
EXPOSE 8080
ENTRYPOINT ["httpd", "-f", "-p", "8080", "-h", "/www"]
```

Build, check, run, push:

```bash
docker build -t registry.example.com/team/site:1.0.0 .
docker images registry.example.com/team/site
docker run --rm -p 8080:8080 registry.example.com/team/site:1.0.0
docker login registry.example.com
docker push registry.example.com/team/site:1.0.0
```

Replace `registry.example.com/team` with your own registry and repository. The build needs network access to the base-image registry, or the layers must already be in your local cache.

## Use the layer cache

Docker rebuilds from the first changed instruction downward. Everything above it comes from the cache.

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 48" role="img" aria-label="Four image layers from bottom to top: base image, dependency file, install step, application code. Code changes most often, so it comes last.">
    <defs><marker id="g0301b-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M129 22H189" marker-end="url(#g0301b-arrow)" />
    <path class="edge" d="M318 22H378" marker-end="url(#g0301b-arrow)" />
    <path class="edge" d="M507 22H567" marker-end="url(#g0301b-arrow)" />
    <g class="node node--muted"><rect x="0" y="0" width="129" height="44" rx="8" /><text x="64" y="22">FROM base</text></g>
    <g class="node node--proc"><rect x="189" y="0" width="129" height="44" rx="8" /><text x="253" y="22">COPY deps</text></g>
    <g class="node node--proc"><rect x="378" y="0" width="129" height="44" rx="8" /><text x="442" y="22">RUN install</text></g>
    <g class="node node--call"><rect x="567" y="0" width="129" height="44" rx="8" /><text x="631" y="22">COPY code</text></g>
  </svg>
  <figcaption>Order lines from least to most changed, so the cache stays valid</figcaption>
</figure>

For a language with dependencies, copy the dependency file first, install, and only then copy the source. A code change then skips the slow install.

## Tags are labels, digests are identities

| Reference | Meaning | Use in GitOps |
|---|---|---|
| `site:latest` | whatever the tag points at today | avoid: the manifest does not change when the image does |
| `site:1.0.0` | a version tag, can still be re-pushed | acceptable, if the registry blocks overwrites |
| `site@sha256:...` | the exact content | best: Git then records precisely what runs |

Why this matters, and how to shrink and harden what you build, is covered elsewhere. Read [small images]({{ site.baseurl }}{% link _ctr/03-03-small-images.md %}) for multi-stage builds and minimal bases, [image risks]({{ site.baseurl }}{% link _ctr/03-01-image-risks.md %}) for non-root users and what ends up inside an image, and [provenance]({{ site.baseurl }}{% link _ctr/03-05-provenance.md %}) for knowing who built an image from what.

> **Note:** The book's example runs a Flask development server as root. Do not ship that. Use a production server and a non-root `USER`.

> **Key idea:** A Dockerfile is the reviewed recipe, the registry holds the result, and Git should point at the result by an immutable tag or digest.
