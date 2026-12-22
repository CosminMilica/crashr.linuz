---
title: "Buildah"
order: 3
level: containers
summary: "Build OCI images without a daemon, either step by step with commands or from a Dockerfile, rootless if you want."
topics: ["Buildah", "daemonless", "rootless", "Podman"]
takeaways:
  - "Buildah builds images with no daemon and can run rootless, even inside a pod without the Docker socket."
  - "Buildah builds, Podman runs, Skopeo copies images between registries."
  - "Build by commands (`buildah from`, `run`, `copy`, `commit`) for scripted images, or `buildah build` for an existing Dockerfile."
  - "Reach for Buildah when the build runs in CI or Kubernetes and no Docker socket is available."
---

## Daemonless and rootless

Docker uses one long-running privileged daemon. The Red Hat container tools split the job: **Buildah** builds images, **Podman** runs them, **Skopeo** copies them between registries. Buildah needs no daemon, can run as a normal user, and can run inside a container without mounting the Docker socket. That makes it a good fit for CI and for pods in a cluster.

| Tool | Job |
|---|---|
| Buildah | build images |
| Podman | run and manage containers and images |
| Skopeo | inspect and copy images between registries |

> **Note:** Buildah runs on Linux (and Linux inside WSL2 or a VM). On macOS and Windows you use `podman machine` or a Linux CI runner. The upstream repository has moved organization; check the current project page for install steps.

## Way 1: build by commands

You get a working container, change it, and commit it.

<figure class="flow" style="--w: 736px">
  <svg viewBox="-2 -2 736 48" role="img" aria-label="Buildah builds an image step by step: create a working container from a base, run and copy into it, set its config, then commit it as an image.">
    <defs><marker id="g0303-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M138 22H198" marker-end="url(#g0303-arrow)" />
    <path class="edge" d="M336 22H396" marker-end="url(#g0303-arrow)" />
    <path class="edge" d="M534 22H594" marker-end="url(#g0303-arrow)" />
    <g class="node node--proc"><rect x="0" y="0" width="138" height="44" rx="8" /><text x="69" y="22">buildah from</text></g>
    <g class="node node--proc"><rect x="198" y="0" width="138" height="44" rx="8" /><text x="267" y="22">run, copy</text></g>
    <g class="node node--proc"><rect x="396" y="0" width="138" height="44" rx="8" /><text x="465" y="22">config</text></g>
    <g class="node node--ok"><rect x="594" y="0" width="138" height="44" rx="8" /><text x="663" y="22">commit</text></g>
  </svg>
  <figcaption>Imperative build: each command works on a working container</figcaption>
</figure>

```bash
ctr=$(buildah from docker.io/library/alpine:3.22)
buildah run "$ctr" -- apk add --no-cache nginx
buildah copy "$ctr" index.html /usr/share/nginx/html/index.html
buildah config --port 80 --cmd 'nginx -g "daemon off;"' "$ctr"
buildah commit "$ctr" registry.example.com/team/site:1.0.0
buildah push registry.example.com/team/site:1.0.0
```

The base tag is only an example: pick a current, pinned one. Because each step is a shell command, the whole build can be a script, with no Dockerfile at all. You can also start from `scratch` and add only your binary.

## Way 2: build from a Dockerfile

Buildah reads the same file Docker does. The current command is `buildah build` (the older `buildah bud` still works as an alias):

```bash
buildah build -f Dockerfile -t registry.example.com/team/site:1.0.0 .
podman run --rm -p 8080:80 registry.example.com/team/site:1.0.0
```

## Which way

| Situation | Use |
|---|---|
| Team already has Dockerfiles | `buildah build`: change the tool, keep the file |
| Need tiny images, scripted layers, no shell in the result | commands, from `scratch` or a minimal base |
| Build runs in CI or on Kubernetes, no Docker socket available | either; this is Buildah's strength |

Buildah is also the engine behind one of Shipwright's strategies ([in-cluster builds]({{ site.baseurl }}{% link _gitops/03-05-in-cluster-builds.md %})), and plugs into Tekton and other pipeline systems. For what to put in the final image, see [small images]({{ site.baseurl }}{% link _ctr/03-03-small-images.md %}).

> **Key idea:** Buildah is the daemonless, rootless image builder: scriptable commands or a plain Dockerfile, with no privileged service to protect.
