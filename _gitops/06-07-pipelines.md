---
title: "Pipelines"
order: 7
level: cloud-native-cicd
summary: "Chain Tasks into a Pipeline with shared workspaces, results and per-Task ServiceAccounts, and run it with a PipelineRun."
topics: ["Pipeline", "PipelineRun", "runAfter", "remote resolution"]
takeaways:
  - "Order comes from `runAfter` and from reading another Task's result; unlinked Tasks run in parallel pods."
  - "Tag the image with the commit SHA from the `fetch` result so each image maps to one commit."
  - "`volumeClaimTemplate` gives each run its own PVC, deleted with its PipelineRun."
  - "`taskRunSpecs` lets deploy use `deployer` and image use `image-pusher`, so no Task holds both powers."
  - "`ClusterTask` and `PipelineResources` are gone; use resolvers and pin what you pull."
---

## From Tasks to a Pipeline

A Pipeline lists Tasks and gives each a name, parameters and workspaces. Order comes from two things: `runAfter`, and any Task that reads another Task's **result**. Tasks with no link between them run in parallel, each in its own pod.

<figure class="flow" style="--w: 764px">
  <svg viewBox="-2 -2 764 150" role="img" aria-label="Pipeline of four Tasks in a row: fetch, build, image and deploy. All four mount the same workspace named source, which is backed by a PVC. The fetch Task produces a commit result that the image and deploy Tasks use as the image tag.">
    <defs><marker id="g0607-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M151 30H199" marker-end="url(#g0607-arrow)" />
    <path class="edge" d="M341 30H389" marker-end="url(#g0607-arrow)" />
    <path class="edge" d="M531 30H579" marker-end="url(#g0607-arrow)" />
    <path class="edge" d="M76 52V108" />
    <path class="edge" d="M266 52V108" />
    <path class="edge" d="M456 52V108" />
    <path class="edge" d="M656 52V108" />
    <text class="edge-label" x="175" y="22">then</text>
    <text class="edge-label" x="365" y="22">then</text>
    <text class="edge-label" x="555" y="22">then</text>
    <g class="node node--proc"><rect x="1" y="10" width="150" height="40" rx="8" /><text x="76" y="30">fetch</text></g>
    <g class="node node--proc"><rect x="201" y="10" width="130" height="40" rx="8" /><text x="266" y="30">build</text></g>
    <g class="node node--proc"><rect x="391" y="10" width="130" height="40" rx="8" /><text x="456" y="30">image</text></g>
    <g class="node node--ok"><rect x="581" y="10" width="150" height="40" rx="8" /><text x="656" y="30">deploy</text></g>
    <g class="node node--muted"><rect x="1" y="110" width="730" height="30" rx="8" /><text x="366" y="125">workspace source (PVC): the files, passed from Task to Task</text></g>
  </svg>
  <figcaption>Each Task is its own pod; only the workspace carries files between them</figcaption>
</figure>

## The Pipeline

It re-uses the Tasks from this section: `build-push` and `kubectl` from earlier modules, plus the shared `git-clone` through the hub resolver, and one Task written inline.

```yaml
apiVersion: tekton.dev/v1
kind: Pipeline
metadata:
  name: build-and-deploy
spec:
  params:
    - name: url
      type: string
    - name: revision
      type: string
      default: main
    - name: image-repo
      type: string
  workspaces:
    - name: source
  tasks:
    - name: fetch
      taskRef:
        resolver: hub
        params:
          - {name: catalog, value: tekton-catalog-tasks}
          - {name: type, value: artifact}
          - {name: kind, value: task}
          - {name: name, value: git-clone}
          - {name: version, value: "0.10"}
      params:
        - {name: url, value: $(params.url)}
        - {name: revision, value: $(params.revision)}
      workspaces:
        - {name: output, workspace: source}
    - name: build
      runAfter: [fetch]
      workspaces:
        - {name: source, workspace: source}
      taskSpec:
        workspaces:
          - name: source
        steps:
          - name: package
            image: maven:3.9-eclipse-temurin-21
            workingDir: $(workspaces.source.path)
            command: ["mvn"]
            args: ["-B", "-DskipTests", "clean", "package"]
    - name: image
      runAfter: [build]
      taskRef:
        name: build-push
      params:
        - name: image
          value: $(params.image-repo):$(tasks.fetch.results.commit)
      workspaces:
        - {name: source, workspace: source}
    - name: deploy
      runAfter: [image]
      taskRef:
        name: kubectl
      params:
        - name: args
          value:
            - create
            - deployment
            - hello-app
            - --image=$(params.image-repo):$(tasks.fetch.results.commit)
```

The image tag is the **commit SHA** from the `fetch` Task's result, so every image maps to one commit.

## The PipelineRun

```yaml
apiVersion: tekton.dev/v1
kind: PipelineRun
metadata:
  generateName: build-and-deploy-
spec:
  pipelineRef:
    name: build-and-deploy
  params:
    - name: url
      value: https://git.example.com/acme/hello-java.git
    - name: image-repo
      value: registry.example.com/acme/hello-app
  taskRunTemplate:
    serviceAccountName: image-pusher
  taskRunSpecs:
    - pipelineTaskName: deploy
      serviceAccountName: deployer
  workspaces:
    - name: source
      volumeClaimTemplate:
        spec:
          accessModes: ["ReadWriteOnce"]
          resources:
            requests:
              storage: 1Gi
```

```
$ kubectl create -f pipelinerun.yaml
$ tkn pipelinerun logs --last -f
```

| Detail | Why |
|---|---|
| `volumeClaimTemplate` | A new PVC per run: runs cannot see each other's files, and the PVC is deleted together with its PipelineRun |
| `ReadWriteOnce` | Fine for Tasks that run one after another. Parallel Tasks on different nodes need another approach |
| `taskRunSpecs` | The deploy Task gets `deployer`, the image Task gets `image-pusher`; no Task holds both powers |
| Inline `taskSpec` | Good for a one-off step; use `taskRef` for anything shared |

## What changed since the book

| Book | Now |
|---|---|
| `tkn hub install task ...` from Tekton Hub | `taskRef` with `resolver: hub` (Artifact Hub), or `git`, `bundles`, `cluster`; nothing is copied into your namespace. Tekton Hub is deprecated |
| `ClusterTask` for shared Tasks | Deprecated; use the `cluster` resolver, which points at a Task in a named namespace |
| `PipelineResources`, `bundle:` on `taskRef` | Removed in v1; use Tasks and the `bundles` resolver |
| `PipelineRun.spec.serviceAccountName` | `spec.taskRunTemplate.serviceAccountName`; per-Task: `taskRunSpecs[].serviceAccountName` |
| `resources` on a step | `computeResources` |
| `apiVersion: tekton.dev/v1beta1` | `tekton.dev/v1` |

Other Pipeline features you will meet: `finally` Tasks that always run (cleanup, notify), `when` expressions to skip a Task, and `matrix` to fan out one Task over several values.

> **Note:** A Pipeline that pulls a Task from `main` of someone else's repository runs their code with your credentials. Pin a version, a bundle digest or a commit SHA, and see [CI and infrastructure]({{ site.baseurl }}{% link _ctr/12-05-ci-and-infrastructure.md %}).

> **Key idea:** A Pipeline wires Tasks together with a shared workspace, params and results, and a PipelineRun runs it; give each Task only the ServiceAccount it needs.
