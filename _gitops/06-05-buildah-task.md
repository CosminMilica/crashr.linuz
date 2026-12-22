---
title: "Buildah Task"
order: 5
level: cloud-native-cicd
summary: "Build an image from the workspace with Buildah, push it with registry credentials, and return its digest."
topics: ["Buildah", "registry Secret", "results", "rootless"]
takeaways:
  - "The build Task takes source from a workspace and registry login from the ServiceAccount."
  - "A `kubernetes.io/dockerconfigjson` Secret needs no Tekton annotation; Tekton writes `~/.docker/config.json`."
  - "Return the pushed digest as a result and deploy by it, because a tag can move."
  - "The `vfs` driver works without special kernel features but is slow and uses a lot of disk."
  - "Image builds in a pod need relaxed privileges, so isolate them in their own namespace and ServiceAccount."
---

## From jar to image

The [build Task]({{ site.baseurl }}{% link _gitops/06-03-build-from-git.md %}) left a compiled app in the workspace. The next Task turns it into an image and pushes it. Kubernetes has no image builder of its own, so the step runs a build tool in a container. Here that tool is Buildah, which you met in [Buildah]({{ site.baseurl }}{% link _gitops/03-03-buildah.md %}).

<figure class="flow" style="--w: 700px">
  <svg viewBox="-2 -2 700 160" role="img" aria-label="Inside one Task pod, a Buildah step reads the Dockerfile and compiled app from the workspace, builds the image and pushes it to the registry using credentials from a Secret on the ServiceAccount. The Task returns the image digest as a result.">
    <defs><marker id="g0605-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H229" marker-end="url(#g0605-arrow)" />
    <path class="edge" d="M411 30H469" marker-end="url(#g0605-arrow)" />
    <path class="edge" d="M320 110V52" marker-end="url(#g0605-arrow)" />
    <path class="edge" d="M411 130H469" marker-end="url(#g0605-arrow)" />
    <text class="edge-label" x="200" y="22">build</text>
    <text class="edge-label" x="440" y="22">push</text>
    <text class="edge-label" x="360" y="86">login</text>
    <text class="edge-label" x="440" y="122">out</text>
    <g class="node node--muted"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">workspace</text></g>
    <g class="node node--proc"><rect x="231" y="10" width="180" height="40" rx="8" /><text x="321" y="30">buildah</text></g>
    <g class="node node--ok"><rect x="471" y="10" width="226" height="40" rx="8" /><text x="584" y="30">registry</text></g>
    <g class="node node--call"><rect x="231" y="110" width="180" height="40" rx="8" /><text x="321" y="130">registry Secret</text></g>
    <g class="node node--muted"><rect x="471" y="110" width="226" height="40" rx="8" /><text x="584" y="130">result: digest</text></g>
  </svg>
  <figcaption>The credentials come from the ServiceAccount, not from a parameter</figcaption>
</figure>

## Registry credentials

```
$ kubectl create secret docker-registry registry-creds \
    --docker-server=registry.example.com \
    --docker-username=ci-bot \
    --docker-password="$REGISTRY_TOKEN"
$ kubectl create serviceaccount image-pusher
$ kubectl patch serviceaccount image-pusher \
    -p '{"secrets": [{"name": "registry-creds"}]}'
```

A `kubernetes.io/dockerconfigjson` Secret needs no Tekton annotation. Tekton writes `~/.docker/config.json` into the pod, and Buildah reads it. Use a robot account that can push to **one** repository.

## The Task

```yaml
apiVersion: tekton.dev/v1
kind: Task
metadata:
  name: build-push
spec:
  params:
    - name: image
      type: string
    - name: dockerfile
      type: string
      default: Dockerfile
    - name: context
      type: string
      default: "."
    - name: tlsVerify
      type: string
      default: "true"
  workspaces:
    - name: source
  results:
    - name: digest
      description: Digest of the pushed image
  steps:
    - name: build-and-push
      image: quay.io/buildah/stable
      workingDir: $(workspaces.source.path)
      env:
        - name: IMAGE
          value: $(params.image)
        - name: DOCKERFILE
          value: $(params.dockerfile)
        - name: CONTEXT
          value: $(params.context)
        - name: TLS_VERIFY
          value: $(params.tlsVerify)
      script: |
        #!/bin/sh
        set -e
        buildah --storage-driver=vfs build --isolation=chroot \
          -f "$DOCKERFILE" -t "$IMAGE" "$CONTEXT"
        buildah --storage-driver=vfs push --tls-verify="$TLS_VERIFY" \
          --digestfile "$(results.digest.path)" "$IMAGE" "docker://$IMAGE"
```

Run it with `tkn task start build-push --serviceaccount image-pusher --param image=registry.example.com/acme/hello-app:1.0.0 --workspace name=source,emptyDir="" --showlog` (the workspace must already hold the source, so in practice you run it from a Pipeline).

## Things to know

| Topic | Detail |
|---|---|
| Result | The pushed digest is what you sign and deploy by; a tag can move. See [Provenance]({{ site.baseurl }}{% link _ctr/03-05-provenance.md %}) |
| `vfs` driver | Works without special kernel features but is slow and uses much disk. Overlay needs more privileges |
| Privileges | Building inside a pod needs relaxed settings (more capabilities, or user namespaces). Check the pod security level of your namespace: [Pod Security Admission]({{ site.baseurl }}{% link _ctr/11-04-pod-security-admission.md %}) and [Rootless]({{ site.baseurl }}{% link _ctr/02-06-user-namespaces-and-rootless.md %}) |
| Pin the image | `quay.io/buildah/stable` is a moving tag; pin a version or digest |
| kaniko | The old default for this job. Its original repository was **archived in 2025**; a fork is maintained, but check its state before you adopt it |
| Other options | [In-cluster builds]({{ site.baseurl }}{% link _gitops/03-05-in-cluster-builds.md %}) compares Buildah, kaniko, Buildpacks and Shipwright |

> **Note:** A step that can build images in a pod is a powerful step. Run it in its own namespace, with a ServiceAccount that has no Kubernetes permissions. Securing CI is covered in [CI and infrastructure]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}).

> **Key idea:** A build Task takes its source from a workspace, its registry login from the ServiceAccount, and returns the image digest as a result for later Tasks to use.
