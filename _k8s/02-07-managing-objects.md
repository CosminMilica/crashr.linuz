---
title: "Managing objects"
order: 7
level: objects
summary: "Three ways to manage objects with kubectl: imperative commands, imperative object configuration and declarative configuration, with their trade-offs and the one-technique rule."
topics: ["kubectl apply", "kubectl create", "kubectl diff", "declarative"]
takeaways:
  - "Imperative commands are quick but leave no record; `--dry-run=client -o yaml` turns one into a starter manifest."
  - "`kubectl replace` swaps the whole spec and throws away fields the cluster filled in, like a LoadBalancer address."
  - "`kubectl apply` patches only what differs from the last applied file, leaving other writers alone; run `kubectl diff` first."
  - "Manage each object with one technique; mixing `create`, `apply` and `edit` leaves an undefined result."
---

## Three techniques

`kubectl` can change a cluster in three styles. They all end with the same stored objects; they differ in what you keep and what the tool works out for you.

<figure class="flow" style="--w: 744px">
  <svg viewBox="-2 -2 744 174" role="img" aria-label="Three rows. Imperative commands: flags on the command line go into kubectl create deployment, which changes the live object. Imperative object configuration: one file goes into kubectl replace, which changes the live object. Declarative configuration: a directory of files goes into kubectl apply, which changes the live object.">
    <defs><marker id="mgmt-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path class="head" d="M0 0L10 5L0 10z" /></marker></defs>
    <path class="edge" d="M211 25H261" marker-end="url(#mgmt-head)" />
    <path class="edge" d="M559 25H609" marker-end="url(#mgmt-head)" />
    <path class="edge" d="M211 85H261" marker-end="url(#mgmt-head)" />
    <path class="edge" d="M559 85H609" marker-end="url(#mgmt-head)" />
    <path class="edge" d="M211 145H261" marker-end="url(#mgmt-head)" />
    <path class="edge" d="M559 145H609" marker-end="url(#mgmt-head)" />
    <g class="node node--proc"><rect x="1" y="5" width="210" height="40" rx="8" /><text x="106" y="25">flags on the CLI</text></g>
    <g class="node node--call"><rect x="261" y="5" width="298" height="40" rx="8" /><text x="410" y="25">kubectl create deployment</text></g>
    <g class="node node--ok"><rect x="609" y="5" width="130" height="40" rx="8" /><text x="674" y="25">live object</text></g>
    <g class="node node--proc"><rect x="1" y="65" width="210" height="40" rx="8" /><text x="106" y="85">one file</text></g>
    <g class="node node--call"><rect x="261" y="65" width="298" height="40" rx="8" /><text x="410" y="85">kubectl replace -f web.yaml</text></g>
    <g class="node node--ok"><rect x="609" y="65" width="130" height="40" rx="8" /><text x="674" y="85">live object</text></g>
    <g class="node node--proc"><rect x="1" y="125" width="210" height="40" rx="8" /><text x="106" y="145">directory configs/</text></g>
    <g class="node node--call"><rect x="261" y="125" width="298" height="40" rx="8" /><text x="410" y="145">kubectl apply -f configs/</text></g>
    <g class="node node--ok"><rect x="609" y="125" width="130" height="40" rx="8" /><text x="674" y="145">live object</text></g>
  </svg>
  <figcaption>The more you keep in files, the more kubectl can work out for you</figcaption>
</figure>

| Technique | Works on | Typical use | Writers | Learning curve |
|---|---|---|---|---|
| Imperative commands | the live object | experiments, one-off tasks | one or more | lowest |
| Imperative object configuration | one file at a time | production | one | middle |
| Declarative object configuration | directories of files | production | one or more | highest |

> **Note:** manage each object with **one** technique. Create it with `kubectl create`, then change it with `kubectl apply`, or edit it with `kubectl edit` after applying a file, and the tools disagree about what the object should look like. The result is undefined.

## Imperative commands

You name the action and give flags. There is no file.

```
kubectl create deployment web --image nginx:1.29
kubectl scale deployment web --replicas 3
kubectl set image deployment/web nginx=nginx:1.29-alpine
kubectl delete deployment web
```

Good: one step, easy to remember. Bad: no record of what you did, no review, no audit trail, and no file to make the next one from. When you only want a starting point for a file, ask for the manifest instead of creating the object. The flag `--dry-run=client` prints what would be sent, and `-o yaml` sets the format:

```
kubectl create deployment web --image nginx:1.29 --dry-run=client -o yaml > web.yaml
```

## Imperative object configuration

You still name the action, but the object comes from a complete file, which can live in Git.

```
kubectl create -f web.yaml
kubectl replace -f web.yaml
kubectl delete -f web.yaml -f cache.yaml
```

Good: files can be reviewed, versioned and reused as templates; the behaviour is simple to follow. Bad: it works best on single files, and any change you or the cluster made to the live object that is not in the file is lost at the next `replace`.

> **Note:** `replace` swaps the whole spec for the file's content. That is dangerous for fields that something else fills in. A Service of type `LoadBalancer`, for example, gets its external address written by the cluster, and `replace` throws it away. Do not use it for kinds whose spec changes without you.

## Declarative object configuration

You keep the files, and `kubectl apply` works out the rest: create what is new, patch what changed, per object. Point it at a directory:

```
kubectl diff -f configs/
kubectl apply -f configs/
kubectl apply -R -f configs/
```

- `kubectl diff` shows what `apply` would change, without changing it. Make it a habit before every apply, and a step in review.
- `-R` goes into subdirectories.
- The kind of change is detected per object, so one directory can hold new objects and updates.

Apply sends a **patch**, not a replacement. It changes the fields that differ between your file and the last applied one, and it leaves other writers' changes alone. So an autoscaler can change `replicas` while you manage the rest from Git, as long as your file does not set that field. To know what you removed, `kubectl apply` keeps the last applied manifest in the `kubectl.kubernetes.io/last-applied-configuration` annotation. `kubectl apply --server-side` moves that bookkeeping to the API server, which tracks which tool owns which field.

Good: it fits Git and review, works on many files, and keeps changes made by others. Bad: the merge rules are subtle, so a surprising result is harder to debug than with `replace`.

A pipeline should always be declarative; the [Deployments]({{ site.baseurl }}{% link _cicd/12-05-deployments.md %}) module of the CI/CD course shows why.

## Which one when

| Situation | Choose |
|---|---|
| try something in a test namespace | imperative commands |
| generate a first manifest | `--dry-run=client -o yaml` |
| one team, a few files, simple rollout | imperative object configuration |
| many objects, several writers, Git as the source of truth | declarative, with `diff` first |

Whatever you pick, `kubectl delete -f file.yaml` removes exactly the objects the file describes. Kustomize and Helm, which build the files for you, are outside this section.

> **Key idea:** imperative commands are quick and leave no record, files give you history and review, and `kubectl apply` on a directory (after `kubectl diff`) gives you the most. Manage each object with a single technique.
