---
title: "Builders & tags"
order: 3
level: containers-in-ci
summary: "Ways to build an image on a CI runner without a privileged Docker daemon, and how to name the result so that every deploy points at exactly one build."
topics: ["BuildKit", "buildah", "kaniko", "tags", "digests"]
takeaways:
  - "Docker in Docker needs a privileged container; on shared CI prefer rootless BuildKit or Buildah."
  - "kaniko was archived in June 2025; do not start a new pipeline on it."
  - "Build for the platform you deploy to, or you get `exec format error`."
  - "Tag by commit SHA for people, deploy by digest for machines; never use `latest` in a pipeline."
  - "Promote by adding a release tag to the tested image (`crane tag`) instead of rebuilding it."
---

## Where the build runs

Most CI jobs build images with `docker build`, which talks to a Docker daemon. On a runner you own that is easy. In a shared or Kubernetes-based CI it is a problem: the daemon runs as root and "Docker in Docker" needs a privileged container, which is a hole in the job's isolation. The container course explains [why that matters]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}) and what a [rootless setup]({{ site.baseurl }}{% link _ctr/02-06-user-namespaces-and-rootless.md %}) changes.

Your options, from the least change to the most:

| Builder | How it works | Use it when |
|---|---|---|
| **Docker + Buildx on the runner** | the daemon on an ephemeral VM runner is thrown away after the job | hosted runners (GitHub-hosted, GitLab SaaS runners) or your own ephemeral VMs; the default choice |
| **BuildKit alone** (`buildctl`, or the `moby/buildkit` image, rootless mode) | the same engine Docker uses, without the Docker daemon; has its own cache export | Kubernetes runners; you want identical behaviour to `docker build` |
| **Buildah** | builds OCI images from a Dockerfile (`buildah bud`/`build`) or by scripting layers; no daemon; runs rootless | Red Hat and Podman based shops; scripted image assembly |
| **Language-native builders** (Jib for Java, `ko` for Go, Cloud Native Buildpacks) | build an image straight from the project, no Dockerfile | one language, many services, and you want reproducible, tidy layers |
| **kaniko** | built images inside a container without a daemon | see the note |

> **Note:** **kaniko** was a popular daemonless builder for Kubernetes CI, but Google archived its repository in June 2025 and it no longer gets fixes. Do not start a new pipeline on the archived upstream. Forks exist, so if you must keep using it, check who maintains the fork you pick; for new work choose rootless BuildKit or Buildah.

All of them produce an **OCI image**, so the registry and the cluster cannot tell which builder you used.

Two practical points that apply to every builder:

- **Build for the platform you deploy to.** If your laptop is arm64 and your cluster is amd64, an image built locally will not start there (`exec format error`). In CI use `--platform linux/amd64,linux/arm64` with Buildx, which emulates or uses native builders; emulation is slow, so build the architectures in parallel jobs if it hurts.
- **One build, many consumers.** Build the image **once** per commit and push it. Do not rebuild "for staging" and "for production": a rebuild can pick up a new base image or new package and give you something you never tested.

## Names: tag or digest

A pushed image is reachable by a **tag** (a movable name) and by a **digest** (the SHA-256 of its manifest; it never moves). The container course explains this in [provenance]({{ site.baseurl }}{% link _ctr/03-05-provenance.md %}). Here is how a pipeline uses both.

<figure class="anatomy">
  <div class="anatomy-parts">
  <span class="part part--1"><code>registry.example.com/shop/api</code><small>repository</small></span>
  <span class="part part--2"><code>:1.4.2-3f9c1a7</code><small>tag: for humans</small></span>
  <span class="part part--4"><code>@sha256:9f3a...</code><small>digest: for machines</small></span>
  </div>
  <figcaption>The tag is a label you can find in a list; the digest is what you deploy and sign</figcaption>
</figure>

A tag scheme that works:

| Tag | Moves? | Used for |
|---|---|---|
| `3f9c1a7` (short commit SHA) | no, one per build | tracing any running pod back to a commit; the **deploy** tag |
| `1.4.2` (release version) | no, written once at release time | what humans and release notes talk about |
| `main`, `pr-123` | yes, every push | preview environments and quick checks, never production |
| `latest` | yes | nothing in a pipeline; many teams forbid it |

Rules:

1. **Immutable tags where the registry allows it.** Registries such as ECR, Docker Hub, Harbor, GitHub Container Registry and Artifact Registry can refuse to overwrite a tag. Turn that on for release and SHA tags; leave it off only for the moving ones (`main`).
2. **Deploy by digest.** The job that pushes the image knows the digest. Write it into the manifest, so the cluster pulls `app@sha256:...`. Even if someone re-points the tag later, production does not change.
3. **Promote, do not rebuild.** To release, add the release tag to the image that already passed the tests (`docker buildx imagetools create -t app:1.4.2 app@sha256:...`, or `crane tag`). The digest does not change, so what is in production is what was tested.
4. **Keep a human-readable tag too**, since a manifest with only digests is hard to read in review. A bot (Renovate, or your pipeline) can write both: `app:1.4.2@sha256:...`.

```
$ docker buildx build -t registry.example.com/shop/api:3f9c1a7 --push \
    --metadata-file meta.json .
$ jq -r '.["containerimage.digest"]' meta.json
sha256:9f3a...
```

> **Note:** a digest of a multi-platform image is the digest of the **index** that lists the per-platform manifests. Deploy the index digest; each node then picks its own platform.

## Cleaning up

Every commit makes an image, so a busy registry fills up. Set a **retention** rule (keep the last N tags per repository, keep everything released, delete untagged images after some days). Do not delete anything a running deployment still references, and remember that a rollback needs the previous image to exist. [Registries]({{ site.baseurl }}{% link _ctr/03-04-registries.md %}) in the container course covers retention and pull-through caches.

> **Key idea:** build each commit once, with a builder that does not need a privileged daemon; name it by commit tag for people and deploy it by digest for machines; and promote that same image through the environments instead of rebuilding it.
