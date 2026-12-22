---
title: "Build from Git"
order: 3
level: cloud-native-cicd
summary: "A Task that clones a repository into a shared workspace and compiles it, with parameters and a workspace."
topics: ["params", "workspaces", "git clone", "Maven"]
takeaways:
  - "A workspace is declared by the Task and bound by the run to a real volume."
  - "`emptyDir` is thrown away with the pod; bind a PVC if you want a cache like `~/.m2`."
  - "`git clone --branch` takes a branch or tag, not a SHA."
  - "Reuse the shared `git-clone` Task through a resolver (`hub`, `git`, `bundles`, `cluster`) instead of writing your own."
  - "Remote resolution is beta and each resolver has its own switch; pin a version or SHA, never a moving branch."
---

## Params and workspaces

A Task becomes useful when it is configurable and can share files.

| Field | Purpose |
|---|---|
| `params` | Named inputs with optional defaults; read as `$(params.name)` |
| `workspaces` | A directory the Task needs; read its path as `$(workspaces.name.path)` |
| `results` | Small values the Task hands to later Tasks (see [Pipelines]({{ site.baseurl }}{% link _gitops/06-07-pipelines.md %})) |

A **workspace** is declared by the Task and **bound** by the run to a real volume. The Task never knows what kind of volume it is.

<figure class="flow" style="--w: 604px">
  <svg viewBox="-2 -2 604 170" role="img" aria-label="Two steps in one pod, clone and then build, both mount the workspace named source. At run time the workspace is bound to an empty directory, a PVC or a volume claim template.">
    <defs><marker id="g0603-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M171 30H229" marker-end="url(#g0603-arrow)" />
    <path class="edge" d="M86 50V108" marker-end="url(#g0603-arrow)" />
    <path class="edge" d="M314 50V108" marker-end="url(#g0603-arrow)" />
    <text class="edge-label" x="200" y="22">then</text>
    <text class="edge-label" x="132" y="84">writes</text>
    <text class="edge-label" x="355" y="84">reads</text>
    <g class="node node--proc"><rect x="1" y="10" width="170" height="40" rx="8" /><text x="86" y="30">step: clone</text></g>
    <g class="node node--proc"><rect x="231" y="10" width="170" height="40" rx="8" /><text x="316" y="30">step: build</text></g>
    <g class="node node--ok"><rect x="1" y="110" width="400" height="40" rx="8" /><text x="201" y="130">workspace: source</text></g>
    <g class="node node--muted"><rect x="441" y="30" width="158" height="40" rx="8" /><text x="520" y="50">emptyDir</text></g>
    <g class="node node--muted"><rect x="441" y="76" width="158" height="40" rx="8" /><text x="520" y="96">PVC</text></g>
    <g class="node node--muted"><rect x="441" y="122" width="158" height="40" rx="8" /><text x="520" y="142">claim template</text></g>
  </svg>
  <figcaption>The Task asks for a directory; the TaskRun decides what backs it</figcaption>
</figure>

## The Task

The example app is any Maven project. Replace the repository URL with your own.

```yaml
apiVersion: tekton.dev/v1
kind: Task
metadata:
  name: build-app
spec:
  params:
    - name: url
      type: string
    - name: revision
      type: string
      default: main
    - name: contextDir
      type: string
      default: "."
  workspaces:
    - name: source
  steps:
    - name: clone
      image: alpine/git
      env:
        - name: URL
          value: $(params.url)
        - name: REVISION
          value: $(params.revision)
      script: |
        #!/bin/sh
        set -e
        git clone --depth 1 --branch "$REVISION" "$URL" "$(workspaces.source.path)/repo"
    - name: build
      image: maven:3.9-eclipse-temurin-21
      workingDir: $(workspaces.source.path)/repo/$(params.contextDir)
      command: ["mvn"]
      args: ["-B", "-DskipTests", "clean", "package"]
```

`--branch` takes a branch or a tag, not a commit SHA. For a SHA, use the catalog `git-clone` Task described below.

## Run it

```
$ kubectl apply -f build-app-task.yaml
$ tkn task start build-app \
    --param url=https://git.example.com/acme/hello-java.git \
    --workspace name=source,emptyDir="" \
    --showlog
```

`emptyDir` is thrown away with the pod: fine for one Task. As a manifest, the binding is `workspaces: [{name: source, emptyDir: {}}]` in the TaskRun.

> **Note:** Maven downloads every dependency on each run, because the cache is in the pod. Bind a second workspace to a PVC for `~/.m2` if builds are slow, or build with a base image that already has the dependencies.

## Do not write the clone step yourself

Cloning has many edge cases (submodules, SHAs, sparse checkout, proxies). Use the shared `git-clone` Task and keep your Task for building. Remote resolution fetches it for you:

```yaml
taskRef:
  resolver: hub
  params:
    - {name: catalog, value: tekton-catalog-tasks}
    - {name: type, value: artifact}
    - {name: kind, value: task}
    - {name: name, value: git-clone}
    - {name: version, value: "0.10"}
```

| Resolver | Fetches a Task from |
|---|---|
| `hub` | The Artifact Hub catalog (Tekton Hub is deprecated; `type: artifact` is the default) |
| `git` | A path in any Git repository, at a branch, tag or SHA |
| `bundles` | An OCI image that holds Tekton objects |
| `cluster` | Another namespace of the same cluster |

> **Note:** `0.10` was the newest `git-clone` on Artifact Hub in December 2026; check for a newer one. Remote resolution is a beta feature: each resolver has its own switch (`enable-hub-resolver`, `enable-git-resolver`, …) in the `resolvers-feature-flags` ConfigMap, so check that the ones you use are on. Pin a version or a commit SHA, never a moving branch.

> **Key idea:** Params make a Task configurable, a workspace is a directory the Task declares and the run provides, and remote resolution lets you reuse shared Tasks instead of copying them.
