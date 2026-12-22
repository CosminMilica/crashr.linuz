---
title: "Registry"
order: 1
level: lab-setup
summary: "Pick a container registry, log in with a token instead of a password, and read an image name."
topics: ["registry", "access token", "image name"]
takeaways:
  - "Log in with a scoped token over stdin, never your account password: `docker login --password-stdin`."
  - "GHCR uses a personal access token, Quay a robot account, Docker Hub an access token."
  - "An image name left without a registry host means Docker Hub."
  - "A tag can point to new content tomorrow; a digest is a content hash and never moves."
---

## What you need it for

The course builds container images and publishes them. The cluster then pulls them from a **registry**. You need one account where you can push.

| Registry | Notes |
|---|---|
| GitHub Container Registry (`ghcr.io`) | free for public images, sits next to your Git repos |
| Quay (`quay.io`) | public cloud or self-hosted; has **robot accounts** |
| Docker Hub (`docker.io`) | the default when a name has no host; pull limits apply to anonymous use |

Any of them works. Pick one and use the same one in every module. For how registries are secured and operated, see [Registries]({{ site.baseurl }}{% link _ctr/03-04-registries.md %}).

## Log in with a token, not your password

Create a credential that can only do what the course needs:

| Registry | Credential | Scope to give it |
|---|---|---|
| GHCR | personal access token | write and read packages, nothing else |
| Quay | robot account | write on your repositories only |
| Docker Hub | access token | read and write, no delete |

```
$ echo "$REGISTRY_TOKEN" | docker login ghcr.io -u YOUR_USER --password-stdin
```

Reading the token from stdin keeps it out of your shell history and the process list. If a token leaks you revoke that one token, and your account stays safe.

> **Note:** never type your account password into `docker login`, and never commit a token to Git. Later modules put the pull credential in a Kubernetes Secret: see [Sealed Secrets]({{ site.baseurl }}{% link _gitops/08-01-sealed-secrets.md %}).

## Read an image name

<figure class="anatomy">
  <div class="anatomy-parts">
    <span class="part part--1"><code>ghcr.io</code><small>registry</small></span>
    <span class="part part--plain"><code>/</code></span>
    <span class="part part--2"><code>acme</code><small>namespace</small></span>
    <span class="part part--plain"><code>/</code></span>
    <span class="part part--3"><code>web</code><small>repository</small></span>
    <span class="part part--plain"><code>:</code></span>
    <span class="part part--4"><code>1.4.2</code><small>tag</small></span>
    <span class="part part--plain"><code>@</code></span>
    <span class="part part--1"><code>sha256:9f2c…</code><small>digest</small></span>
  </div>
  <figcaption>A full image reference: where, whose, which image, which version, which exact content</figcaption>
</figure>

| Part | What to remember |
|---|---|
| registry | left out means Docker Hub |
| namespace | your user or organization; you can only push under yours |
| tag | a movable label; the same tag can point to new content tomorrow |
| digest | a hash of the content; it never moves |

Tags are for humans, digests are for machines. GitOps tools need to know exactly what runs, so later modules pin versions and talk about digests again.

> **Key idea:** push with a scoped token, never a password, and remember that a tag can move while a digest cannot.
